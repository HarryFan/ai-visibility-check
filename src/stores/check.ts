import { defineStore } from 'pinia'
import { analyze } from '../../shared/analyze'
import { DEMO_SITES, XSS_TEST_SITE, type DemoSite } from '../../shared/fixtures'
import type { Report } from '../../shared/types'
import { ClientError, requestCheck } from '../lib/api'

export type Phase = 'idle' | 'checking' | 'revealing' | 'done' | 'error'

interface State {
  phase: Phase
  url: string
  report: Report | null
  error: ClientError | null
  /** 結果逐項出現：已顯示到第幾項 */
  revealed: number
  /** 這次是示範資料還是真的檢查 */
  source: 'live' | 'demo' | null
  lastDemoId: string | null
  /** 模擬失敗示範：第一次失敗、重試成功 */
  failDemoAttempts: number
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
let controller: AbortController | null = null

export const useCheckStore = defineStore('check', {
  state: (): State => ({
    phase: 'idle',
    url: '',
    report: null,
    error: null,
    revealed: 0,
    source: null,
    lastDemoId: null,
    failDemoAttempts: 0,
  }),

  getters: {
    busy: (s) => s.phase === 'checking' || s.phase === 'revealing',
  },

  actions: {
    async reveal(report: Report) {
      this.report = report
      this.phase = 'revealing'
      this.revealed = 0
      for (let i = 1; i <= report.checks.length; i++) {
        await sleep(110)
        this.revealed = i
      }
      this.phase = 'done'
    },

    async runLive(url: string) {
      if (this.busy) return
      controller?.abort()
      controller = new AbortController()
      const timer = setTimeout(() => controller?.abort(), 20_000)
      this.url = url
      this.source = 'live'
      this.lastDemoId = null
      this.error = null
      this.report = null
      this.phase = 'checking'
      try {
        const report = await requestCheck(url, controller.signal)
        await this.reveal(report)
      } catch (e) {
        this.error = e instanceof ClientError ? e : new ClientError('SERVER_ERROR', '檢查時發生問題，請稍後再試')
        this.phase = 'error'
      } finally {
        clearTimeout(timer)
      }
    },

    async runDemo(id: string) {
      if (this.busy) return
      this.source = 'demo'
      this.lastDemoId = id
      this.error = null
      this.report = null
      this.phase = 'checking'

      if (id === 'fail') {
        this.url = 'https://slow-site.example/'
        await sleep(1500)
        this.failDemoAttempts++
        if (this.failDemoAttempts % 2 === 1) {
          this.error = new ClientError('TIMEOUT', '網站太久沒有回應（模擬）。按「再試一次」會成功。')
          this.phase = 'error'
          return
        }
        const site = DEMO_SITES[1]
        await this.reveal(analyze({ ...site.input, inputUrl: this.url, finalUrl: this.url, demo: true }))
        return
      }

      const site: DemoSite | undefined = [...DEMO_SITES, XSS_TEST_SITE].find((s) => s.id === id)
      if (!site) return
      this.url = site.input.inputUrl
      await sleep(700)
      await this.reveal(analyze({ ...site.input, demo: true }))
    },

    retry() {
      if (this.source === 'demo' && this.lastDemoId) return this.runDemo(this.lastDemoId)
      if (this.url) return this.runLive(this.url)
    },

    reset() {
      controller?.abort()
      this.$reset()
    },
  },
})
