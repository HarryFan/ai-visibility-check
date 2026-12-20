import { describe, expect, it } from 'vitest'
import { analyze } from '../shared/analyze'
import { DEMO_SITES, XSS_TEST_SITE } from '../shared/fixtures'

const byId = (id: string) => {
  const site = DEMO_SITES.find((s) => s.id === id)!
  return analyze({ ...site.input, demo: true })
}
const status = (r: ReturnType<typeof analyze>, id: string) => r.checks.find((c) => c.id === id)!.status

describe('analyze', () => {
  it('單頁網站：擋 AI 搜尋、沒文字、語系錯都抓得到', () => {
    const r = byId('spa')
    expect(status(r, 'robots')).toBe('fail')
    expect(status(r, 'noJsText')).toBe('fail')
    expect(status(r, 'jsonLd')).toBe('fail')
    expect(r.score).toBeLessThan(30)
    expect(r.topFixes).toHaveLength(3)
    expect(r.topFixes[0]).toBe('robots')
  })

  it('WordPress 範例：中文內容標成英文、JSON-LD 壞掉、兩個 H1', () => {
    const r = byId('wp')
    expect(status(r, 'lang')).toBe('fail')
    expect(status(r, 'jsonLd')).toBe('fail')
    expect(status(r, 'headings')).toBe('warn')
    expect(status(r, 'openGraph')).toBe('warn')
    expect(status(r, 'sitemap')).toBe('pass')
  })

  it('好網站：只擋訓練爬蟲算警告、分數高', () => {
    const r = byId('good')
    expect(status(r, 'robots')).toBe('warn')
    expect(status(r, 'lang')).toBe('pass')
    expect(status(r, 'jsonLd')).toBe('pass')
    expect(r.score).toBeGreaterThanOrEqual(85)
  })

  it('分數 = 各項得分加總，最高 100', () => {
    const r = byId('good')
    expect(r.checks.reduce((s, c) => s + c.weight, 0)).toBe(100)
    expect(r.score).toBe(r.checks.reduce((s, c) => s + c.score, 0))
  })

  it('惡意 HTML 只會變成純文字資料，不會被當成標籤', () => {
    const r = analyze({ ...XSS_TEST_SITE.input, demo: true })
    const title = r.checks.find((c) => c.id === 'title')!.found
    expect(title).toContain("<img src=x onerror=alert('XSS')>")
    // Report 是純 JSON 資料，沒有任何欄位是 HTML；前端一律用 {{ }} 顯示
    expect(JSON.parse(JSON.stringify(r))).toEqual(r)
  })
})
