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

describe('網站語系', () => {
  const hant = '歡迎來到我們的網站，這裡可以預約與訂購。'.repeat(5)
  const hans = '欢迎来到我们的网站，这里可以预约与订购。'.repeat(5)
  const ja = '東京都渋谷区の美容室です。ご予約はお電話でどうぞ。'.repeat(5)
  // 繁體網站夾帶不少日文、日文網站幾乎都是漢字：都要以標示為準
  const jaClass = '日語教室招生中，小班教學，由日籍老師授課，歡迎電話預約試聽。課程包含五十音：あいうえおかきくけこ。'.repeat(3)
  const jaKanji = '株式会社東京製作所 会社概要 事業内容 採用情報 製品一覧 品質管理 環境方針 お問い合わせ 本社所在地東京都千代田区丸内一丁目 代表取締役社長 設立年月日 資本金 従業員数 主要取引先 営業時間 電話番号'
  const lang = (attr: string, text: string) =>
    analyze({ inputUrl: 'x', finalUrl: 'https://a.example/', html: `<html lang="${attr}"><body>${text}</body></html>`, robots: null, llms: null, sitemapUrl: null })
      .checks.find((c) => c.id === 'lang')!

  it.each([
    ['zh-TW', '繁體', hant, 'pass'],
    ['zh-HK', '繁體', hant, 'pass'],
    ['zh-Hant-HK', '繁體', hant, 'pass'],
    ['zh-CN', '繁體', hant, 'warn'],
    ['en', '繁體', hant, 'fail'],
    ['ja', '繁體', hant, 'fail'],
    ['zh-CN', '簡體', hans, 'pass'],
    ['zh-TW', '簡體', hans, 'warn'],
    ['ja', '日文', ja, 'pass'],
    ['en', '日文', ja, 'fail'],
    ['zh-TW', '繁體日語教室', jaClass, 'pass'],
    ['ja', '漢字很多的日文', jaKanji, 'pass'],
    ['zh-TW', '日文', ja.replace(/[\u4e00-\u9fff]/g, 'の'), 'fail'],
    ['zh-TW', '夾雜少量日文的繁體', hant + '日の出', 'pass'],
  ])('lang="%s"＋%s內容', (attr, _name, text, want) => expect(lang(attr, text).status).toBe(want))

  it('zh_TW 用了底線，要說明是格式寫錯', () => {
    for (const attr of ['zh_TW', 'zh_Hant_TW']) {
      expect(lang(attr, hant)).toMatchObject({ status: 'fail', found: expect.stringContaining('連字號') })
    }
    expect(lang('en', hant).found).not.toContain('連字號')
  })

  it('說明文字要對得上實際內容', () => {
    expect(lang('zh-CN', hant).found).toContain('內容看起來是繁體')
    expect(lang('zh-TW', hans).found).toContain('內容看起來是簡體')
    expect(lang('en', ja).found).toContain('內容看起來是日文')
  })
})

describe('網頁標題', () => {
  const title = (html: string) =>
    analyze({ inputUrl: 'x', finalUrl: 'https://a.example/', html, robots: null, llms: null, sitemapUrl: null })
      .checks.find((c) => c.id === 'title')!
  const icon = '<svg><title>購物車圖示說明文字</title></svg>'

  it('SVG 圖示裡的 <title> 不算網頁標題', () => {
    expect(title(`<html><head></head><body>${icon}</body></html>`).status).toBe('fail')
  })

  it('SVG 排在前面時，仍然讀到真正的網頁標題', () => {
    const r = title(`<html>${icon}<head><title>小島咖啡的手沖咖啡豆</title></head><body></body></html>`)
    expect(r).toMatchObject({ status: 'pass', found: expect.stringContaining('小島咖啡') })
  })
})

describe('爬蟲與收錄', () => {
  const good = DEMO_SITES.find((s) => s.id === 'good')!.input
  const robots = (body: string, head = '') =>
    analyze({ ...good, html: good.html.replace('</head>', `${head}</head>`), robots: { status: 200, contentType: 'text/plain', body } })
      .checks.find((c) => c.id === 'robots')!
  const open = 'User-agent: *\nAllow: /'

  it.each(['Googlebot', 'Bingbot', 'OAI-SearchBot', 'PerplexityBot', 'Claude-SearchBot'])('擋了搜尋用的 %s 就算未通過', (bot) => {
    expect(robots(`User-agent: ${bot}\nDisallow: /`)).toMatchObject({ status: 'fail', score: 0, found: expect.stringContaining(bot) })
  })

  it.each(['GPTBot', 'ClaudeBot', 'Google-Extended'])('只擋訓練用的 %s 是建議改善', (bot) => {
    expect(robots(`User-agent: ${bot}\nDisallow: /`).status).toBe('warn')
  })

  it.each([
    ['robots', 'noindex, nofollow'],
    ['ROBOTS', 'NOFOLLOW,NOINDEX'],
    ['robots', 'none'],
    ['googlebot', 'noindex'],
    ['bingbot', 'noindex'],
  ])('<meta name="%s" content="%s"> 算未通過', (name, content) => {
    const r = robots(open, `<meta name="${name}" content="${content}">`)
    expect(r).toMatchObject({ status: 'fail', score: 0, found: expect.stringContaining('noindex') })
  })

  it('前面有允許收錄的 meta，後面的 noindex 仍然抓得到', () => {
    expect(robots(open, '<meta name="robots" content="index"><meta name="robots" content="noindex">').status).toBe('fail')
  })

  it('沒有 robots.txt 時也要檢查 noindex', () => {
    const r = analyze({ ...good, robots: null, html: good.html.replace('</head>', '<meta name="robots" content="noindex"></head>') })
    expect(status(r, 'robots')).toBe('fail')
  })

  it.each([
    ['robots', 'index, follow, max-image-preview:large'],
    ['robots', 'noimageindex'],
    ['description', 'noindex'],
  ])('<meta name="%s" content="%s"> 不會誤判', (name, content) => {
    expect(robots(open, `<meta name="${name}" content="${content}">`).status).toBe('pass')
  })
})
