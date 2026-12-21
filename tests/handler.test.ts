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
        'https://a.example/s.xml': { contentType: 'application/xml', body: '<?xml version="1.0"?><urlset></urlset>' },
      }
      const hit = map[url]
      return { status: hit ? 200 : 404, finalUrl: url, contentType: hit?.contentType || 'text/html', body: hit?.body || '', truncated: false }
    }
    const r = await runCheck('https://a.example/', fake as never)
    expect(asked).toEqual(['https://a.example/', 'https://a.example/robots.txt', 'https://a.example/llms.txt', 'https://a.example/s.xml'])
    expect(r.checks.find((c) => c.id === 'sitemap')!.status).toBe('pass')
    expect(r.demo).toBe(false)
  })

  // 抓得到的檔案才列出來；'throw' = 逾時或連線失敗，沒列到 = 404
  const site = (files: Record<string, string>) =>
    (async (url: string) => {
      const body = url === 'https://a.example/' ? '<html></html>' : files[new URL(url).pathname]
      if (body === 'throw') throw new Error('timeout')
      return { status: body === undefined ? 404 : 200, finalUrl: url, contentType: 'text/html', body: body || '', truncated: false }
    }) as never
  const check = async (files: Record<string, string>, id: string) =>
    (await runCheck('https://a.example/', site(files))).checks.find((c) => c.id === id)!

  it('robots.txt 抓取失敗不能當成「沒有 robots.txt」', async () => {
    expect(await check({ '/robots.txt': 'throw' }, 'robots')).toMatchObject({ status: 'warn', found: expect.stringContaining('讀取失敗') })
    expect(await check({}, 'robots')).toMatchObject({ status: 'pass', found: expect.stringContaining('沒有 robots.txt') })
  })

  it('llms.txt 抓取失敗跟不存在分開說明', async () => {
    expect((await check({ '/llms.txt': 'throw' }, 'llmsTxt')).found).toContain('讀取失敗')
    expect((await check({}, 'llmsTxt')).found).toBe('沒有 /llms.txt')
  })

  it.each([
    ['404', undefined, 'fail'],
    ['連線失敗，無法判斷', 'throw', 'warn'],
    ['其實是網頁', '<!doctype html><html></html>', 'fail'],
    ['XML', '<urlset></urlset>', 'pass'],
    ['有命名空間前綴', '<sm:urlset></sm:urlset>', 'pass'],
    ['RSS', '<rss version="2.0"></rss>', 'pass'],
    ['純文字網址清單', 'https://a.example/page', 'pass'],
  ])('robots 宣告的 sitemap：%s', async (_name, body, want) => {
    const files = { '/robots.txt': 'Sitemap: https://a.example/s.xml', ...(body === undefined ? {} : { '/s.xml': body }) }
    const r = await check(files, 'sitemap')
    expect(r.status).toBe(want)
    expect(r.found).toContain('https://a.example/s.xml')
  })

  it('.gz 網址回傳網頁不算 sitemap', async () => {
    const robots = { '/robots.txt': 'Sitemap: https://a.example/s.xml.gz' }
    expect((await check({ ...robots, '/s.xml.gz': '<!doctype html>找不到' }, 'sitemap')).status).toBe('fail')
    expect((await check({ ...robots, '/s.xml.gz': '\u001f\ufffd' }, 'sitemap')).status).toBe('pass')
  })

  it('robots.txt 讀取失敗時，不能說它「沒寫 Sitemap」', async () => {
    expect((await check({ '/robots.txt': 'throw' }, 'sitemap')).found).toContain('robots.txt 讀取失敗')
  })

  it('宣告多個 sitemap，其中一個能用就算有', async () => {
    const robots = 'Sitemap: https://a.example/old.xml\nSitemap: /s.xml'
    expect((await check({ '/robots.txt': robots, '/s.xml': '<sitemapindex></sitemapindex>' }, 'sitemap')).status).toBe('pass')
  })

  it('宣告的 sitemap 失效時，改找常見位置', async () => {
    const robots = { '/robots.txt': 'Sitemap: https://a.example/old.xml' }
    const r = await check({ ...robots, '/sitemap.xml': '<urlset></urlset>' }, 'sitemap')
    expect(r.status).toBe('warn')
    expect(r.found).toContain('https://a.example/sitemap.xml')
    expect(r.found).toContain('https://a.example/old.xml')
    // 常見位置也沒有，才算未通過
    expect((await check(robots, 'sitemap')).status).toBe('fail')
    // 宣告的只是逾時，不能說它失效
    expect((await check({ '/robots.txt': robots['/robots.txt'], '/old.xml': 'throw' }, 'sitemap')).found).toContain('無法判斷')
  })

  it('不是 HTML 會回 NOT_HTML', async () => {
    const fake = async (url: string) => ({ status: 200, finalUrl: url, contentType: 'image/png', body: '', truncated: false })
    await expect(runCheck('https://a.example/logo.png', fake as never)).rejects.toMatchObject({ code: 'NOT_HTML' })
  })
})
