// 示範資料（Mock）：虛構的網站，網域用保留的 .example，畫面上會標示「示範資料」。
// 示範模式跟正式檢查走同一個 analyze()，差別只在資料來源。
import type { AnalyzeInput } from './types'

export interface DemoSite {
  id: string
  name: string
  note: string
  input: Omit<AnalyzeInput, 'demo' | 'now'>
}

const longZh =
  '我們是一家位在台北大安的小花店，每天早上到花市挑選當季花材，提供客製花束、婚禮佈置與企業節慶花禮。' +
  '店裡的花藝師都有十年以上經驗，會依照你的預算與收花人的喜好搭配。台北市區可以當日配送，其他縣市提供冷藏宅配。' +
  '週一到週六 10:00–19:00 營業，週日公休。歡迎來店挑選，也可以透過 LINE 預約。'

export const DEMO_SITES: DemoSite[] = [
  {
    id: 'spa',
    name: '小島咖啡（示範）',
    note: '用 JavaScript 產生畫面的單頁網站，常見問題一次看',
    input: {
      inputUrl: 'https://island-coffee.example/',
      finalUrl: 'https://island-coffee.example/',
      html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Vite App</title>
<script type="module" src="/assets/index.js"></script></head><body><div id="app"></div></body></html>`,
      robots: {
        status: 200,
        contentType: 'text/plain',
        body: 'User-agent: GPTBot\nDisallow: /\n\nUser-agent: OAI-SearchBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n',
      },
      llms: { status: 404, contentType: 'text/html', body: '' },
      sitemapUrl: null,
    },
  },
  {
    id: 'wp',
    name: '木頭工作室（示範）',
    note: 'WordPress 網站，基本有做，但語系與結構化資料沒設好',
    input: {
      inputUrl: 'https://wood-studio.example',
      finalUrl: 'https://www.wood-studio.example/',
      html: `<!doctype html><html lang="en-US"><head><meta charset="utf-8">
<title>木頭工作室｜手作原木家具｜台中</title>
<meta name="description" content="台中原木家具工作室，客製餐桌、書桌與收納櫃，從設計到安裝一次完成，歡迎預約參觀工作室。">
<link rel="canonical" href="https://www.wood-studio.example/">
<meta property="og:title" content="木頭工作室">
<script type="application/ld+json">{ "@context": "https://schema.org", "@type": "Organization", "name": "木頭工作室", }</script>
</head><body><header><h1>木頭工作室</h1></header><main><h1>手作原木家具</h1>
<p>${longZh.replace(/花/g, '木')}</p><h2>作品集</h2><p>客製餐桌、書桌、收納櫃。</p></main></body></html>`,
      robots: {
        status: 200,
        contentType: 'text/plain',
        body: 'User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n\nSitemap: https://www.wood-studio.example/wp-sitemap.xml\n',
      },
      llms: { status: 404, contentType: 'text/html', body: '' },
      sitemapUrl: 'https://www.wood-studio.example/wp-sitemap.xml',
    },
  },
  {
    id: 'good',
    name: '好日子花店（示範）',
    note: '大部分都做對了，看看及格的網站長什麼樣子',
    input: {
      inputUrl: 'https://good-day-flowers.example/',
      finalUrl: 'https://good-day-flowers.example/',
      html: `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8">
<title>好日子花店｜客製花束與婚禮佈置｜台北大安</title>
<meta name="description" content="台北大安的社區花店，每天到花市挑選當季花材，提供客製花束、婚禮佈置與企業節慶花禮，台北市區當日配送。">
<link rel="canonical" href="https://good-day-flowers.example/">
<meta property="og:title" content="好日子花店"><meta property="og:description" content="客製花束與婚禮佈置">
<meta property="og:image" content="https://good-day-flowers.example/og.jpg">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Florist","name":"好日子花店"},{"@type":"WebSite","name":"好日子花店"}]}</script>
</head><body><h1>好日子花店</h1><p>${longZh}</p><h2>客製花束</h2><p>依預算搭配。</p><h2>門市資訊</h2><p>台北市大安區。</p></body></html>`,
      robots: {
        status: 200,
        contentType: 'text/plain',
        body: 'User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n\nSitemap: https://good-day-flowers.example/sitemap.xml\n',
      },
      llms: { status: 200, contentType: 'text/plain', body: '# 好日子花店\n> 台北大安的社區花店。\n' },
      sitemapUrl: 'https://good-day-flowers.example/sitemap.xml',
    },
  },
]

/** 資安測試頁：標題、描述、JSON-LD 都夾帶 HTML／腳本，用來驗證畫面一律當文字顯示 */
export const XSS_TEST_SITE: DemoSite = {
  id: 'xss',
  name: '資安測試頁（示範）',
  note: '網頁內容夾帶惡意 HTML，畫面應該原封不動顯示成文字、不會執行',
  input: {
    inputUrl: 'https://xss-test.example/',
    finalUrl: 'https://xss-test.example/',
    html: `<!doctype html><html lang="zh-Hant-TW"><head>
<title>&lt;img src=x onerror=alert('XSS')&gt; 測試商店</title>
<meta name="description" content="<script>alert('XSS')</script> 這段描述夾帶腳本，用來測試畫面會不會執行。">
<link rel="canonical" href="javascript:alert('XSS')">
</head><body><h1>測試</h1><p>${longZh}</p></body></html>`,
    robots: null,
    llms: { status: 200, contentType: 'text/plain', body: '<svg onload=alert(1)> llms' },
    sitemapUrl: null,
  },
}
