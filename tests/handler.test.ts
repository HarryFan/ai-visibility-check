import { describe, expect, it } from 'vitest'
import handler from '../netlify/functions/check'
import { runCheck } from '../server/runCheck'
import type { SafeFetchResult } from '../server/safeFetch'

const ctx = (ip: string) => ({ ip }) as never
const post = (body: unknown) =>
  new Request('http://localhost/api/check', { method: 'POST', body: JSON.stringify(body) })

describe('POST /api/check', () => {
  it('內網網址回 400 BLOCKED_HOST', async () => {
    const res = await handler(post({ url: 'http://169.254.169.254/latest/meta-data/' }), ctx('9.9.9.1'))
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: 'BLOCKED_HOST' })
  })

  it('格式錯誤回 400 INVALID_URL', async () => {
    const res = await handler(post({ url: 'file:///etc/passwd' }), ctx('9.9.9.2'))
    expect(await res.json()).toMatchObject({ error: 'INVALID_URL' })
  })

  it('同一個 IP 第 6 次回 429 並帶 Retry-After', async () => {
    const statuses: number[] = []
    for (let i = 0; i < 6; i++) {
      const res = await handler(post({ url: 'http://127.0.0.1' }), ctx('9.9.9.3'))
      statuses.push(res.status)
      if (res.status === 429) expect(Number(res.headers.get('Retry-After'))).toBeGreaterThan(0)
    }
    expect(statuses).toEqual([400, 400, 400, 400, 400, 429])
  })

  it('GET 不接受', async () => {
    const res = await handler(new Request('http://localhost/api/check'), ctx('9.9.9.4'))
    expect(res.status).toBe(405)
  })
})

describe('runCheck（假的抓取器）', () => {
  it('會抓首頁、robots、llms，並從 robots 讀到 sitemap', async () => {
    const asked: string[] = []
    const fake = async (url: string): Promise<SafeFetchResult> => {
      asked.push(url)
      const map: Record<string, Partial<SafeFetchResult>> = {
        'https://a.example/': {
          contentType: 'text/html',
          body: '<html lang="zh-Hant-TW"><head><title>測試網站標題夠長</title></head><body><h1>嗨</h1></body></html>',
        },
        'https://a.example/robots.txt': { contentType: 'text/plain', body: 'User-agent: *\nAllow: /\nSitemap: https://a.example/s.xml' },
      }
      const hit = map[url]
      return { status: hit ? 200 : 404, finalUrl: url, contentType: hit?.contentType || 'text/html', body: hit?.body || '', truncated: false }
    }
    const r = await runCheck('https://a.example/', fake as never)
    expect(asked).toEqual(['https://a.example/', 'https://a.example/robots.txt', 'https://a.example/llms.txt'])
    expect(r.checks.find((c) => c.id === 'sitemap')!.status).toBe('pass')
    expect(r.demo).toBe(false)
  })

  it('不是 HTML 會回 NOT_HTML', async () => {
    const fake = async (url: string) => ({ status: 200, finalUrl: url, contentType: 'image/png', body: '', truncated: false })
    await expect(runCheck('https://a.example/logo.png', fake as never)).rejects.toMatchObject({ code: 'NOT_HTML' })
  })
})
