// 狀態管理（Pinia store）：用假的 fetch 與假的計時器，測流程與錯誤恢復，不連網
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { analyze } from '../shared/analyze'
import { DEMO_SITES } from '../shared/fixtures'
import { useCheckStore } from '../src/stores/check'

const report = analyze({ ...DEMO_SITES[1].input })
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })

/** 跑完逐項出現的動畫（每項 110ms） */
const settle = () => vi.advanceTimersByTimeAsync(5000)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('check store', () => {
  it('正常流程：checking → revealing → done，11 項逐一出現', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(report)))
    const store = useCheckStore()
    const run = store.runLive('https://a.example/')
    expect(store.phase).toBe('checking')
    await vi.advanceTimersByTimeAsync(0)
    expect(store.phase).toBe('revealing')
    await settle()
    await run
    expect(store.phase).toBe('done')
    expect(store.revealed).toBe(report.checks.length)
    expect(store.report?.score).toBe(report.score)
  })

  it('檢查中再按一次不會重複送出', async () => {
    const fetch = vi.fn(async () => json(report))
    vi.stubGlobal('fetch', fetch)
    const store = useCheckStore()
    const first = store.runLive('https://a.example/')
    void store.runLive('https://b.example/')
    await settle()
    await first
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(store.url).toBe('https://a.example/')
  })

  it('被限流：顯示 RATE_LIMITED，等待秒數取自 Retry-After', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'RATE_LIMITED', message: 'x' }, 429, { 'Retry-After': '42' })))
    const store = useCheckStore()
    await store.runLive('https://a.example/')
    expect(store.phase).toBe('error')
    expect(store.error?.code).toBe('RATE_LIMITED')
    expect(store.error?.retryAfter).toBe(42)
  })

  it('失敗後重試成功：錯誤清掉，拿到報告', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json({ error: 'TIMEOUT', message: '網站太慢' }, 504))
      .mockResolvedValueOnce(json(report))
    vi.stubGlobal('fetch', fetch)
    const store = useCheckStore()
    await store.runLive('https://a.example/')
    expect(store.error?.code).toBe('TIMEOUT')
    const retry = store.retry()
    expect(store.error).toBeNull()
    await settle()
    await retry
    expect(store.phase).toBe('done')
    expect(fetch).toHaveBeenLastCalledWith('/api/check', expect.objectContaining({ body: JSON.stringify({ url: 'https://a.example/' }) }))
  })

  it('平台回 502 的 HTML 錯誤頁：當成伺服器錯誤，不是「服務沒有啟動」', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<!doctype html><h1>502</h1>', { status: 502 })))
    const store = useCheckStore()
    await store.runLive('https://a.example/')
    expect(store.error?.code).toBe('SERVER_ERROR')
  })

  it('本機沒有後端（404）：提示用 netlify dev 或示範資料', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Not Found', { status: 404 })))
    const store = useCheckStore()
    await store.runLive('https://a.example/')
    expect(store.error?.code).toBe('NO_API')
  })

  it('斷線：顯示 NETWORK', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    const store = useCheckStore()
    await store.runLive('https://a.example/')
    expect(store.error?.code).toBe('NETWORK')
  })

  it('模擬逾時示範：第一次失敗，再試一次成功', async () => {
    const store = useCheckStore()
    const first = store.runDemo('fail')
    await settle()
    await first
    expect(store.error?.code).toBe('TIMEOUT')
    const retry = store.retry()
    await settle()
    await retry
    expect(store.phase).toBe('done')
    expect(store.report?.demo).toBe(true)
  })

  it('模擬逾時示範：沒重試就改點別的，再點一次仍然先逾時', async () => {
    const store = useCheckStore()
    const demo = async (id: string) => {
      const run = store.runDemo(id)
      await settle()
      await run
    }
    await demo('fail')
    await demo('good')
    expect(store.phase).toBe('done')
    await demo('fail')
    expect(store.error?.code).toBe('TIMEOUT')
    await demo('fail')
    expect(store.error?.code).toBe('TIMEOUT')
  })

  it('模擬逾時示範：重試後是木頭工作室的報告，網址跟逾時的一樣', async () => {
    const store = useCheckStore()
    const first = store.runDemo('fail')
    await settle()
    await first
    const { url } = store
    const retry = store.retry()
    await settle()
    await retry
    expect(store.report?.score).toBe(report.score)
    expect(store.report?.inputUrl).toBe(url)
    expect(store.url).toBe(url)
  })

  it('換一個網址：回到初始狀態', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(report)))
    const store = useCheckStore()
    const run = store.runLive('https://a.example/')
    await settle()
    await run
    store.reset()
    expect(store.phase).toBe('idle')
    expect(store.report).toBeNull()
    expect(store.url).toBe('')
  })
})
