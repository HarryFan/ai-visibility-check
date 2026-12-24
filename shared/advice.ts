// 每一項檢查的白話說明與改法（範本文字，不經過 AI）。
// WordPress 步驟以 Yoast SEO / Rank Math 這類常見外掛為準；其他平台請看「給工程師」。
import type { CheckId } from './types'

export interface Advice {
  /** 一句話改法，給分數條的提示框用 */
  short: string
  why: string
  wordpress: string[]
  engineer: string
}

export const ADVICE: Record<CheckId, Advice> = {
  robots: {
    short: '刪掉 robots.txt 裡擋住爬蟲的「Disallow: /」，網頁也不要設 noindex。',
    why: 'robots.txt 是網站給爬蟲的「門禁表」。如果把 ChatGPT、Perplexity 的搜尋爬蟲擋在門外，AI 搜尋就很難讀到你的網站。Google 和 Bing 的 AI 回答取自一般搜尋的索引，所以擋了 Googlebot、Bingbot，或在網頁設了 noindex（要求不要收錄），它們的 AI 回答也很難用到你的內容。',
    wordpress: [
      '到「設定 → 閱讀」，確認沒有勾選「阻擋搜尋引擎索引這個網站」。',
      '如果只有這一頁被設成 noindex：用 Yoast SEO 或 Rank Math 編輯這一頁，在「進階」設定裡允許搜尋引擎收錄。',
      '如果用 Yoast SEO：到「Yoast SEO → 工具 → 檔案編輯器」打開 robots.txt。',
      '刪掉針對 Googlebot、Bingbot、OAI-SearchBot、PerplexityBot、Claude-SearchBot 的「Disallow: /」那幾行。',
    ],
    engineer: `# 1. 網頁 <head> 裡如果有這行，刪掉：<meta name="robots" content="noindex">

# 2. robots.txt：允許搜尋與 AI 搜尋爬蟲
User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: *
Allow: /

Sitemap: https://你的網域/sitemap.xml`,
  },
  noJsText: {
    short: '把品牌介紹、服務項目直接寫進網頁，不要全靠 JavaScript 產生。',
    why: '很多 AI 爬蟲不會執行 JavaScript。如果網站內容要等 JavaScript 跑完才出現，爬蟲看到的就是一張白紙。',
    wordpress: [
      'WordPress 預設是伺服器產生內容，通常沒問題。',
      '如果首頁用了大量動態區塊（輪播、頁籤），把重要的品牌介紹、服務項目改成一般文字區塊。',
      '用「檢視原始碼」（Ctrl+U）搜尋你的品牌介紹文字，搜得到才代表爬蟲看得到。',
    ],
    engineer: `<!-- 改用伺服器端渲染（SSR）或預先產生靜態頁（SSG） -->
<!-- Vue：Nuxt（ssr: true 或 nuxi generate）；React：Next.js -->
<!-- 至少讓首頁的 <h1>、品牌介紹、服務項目直接出現在 HTML 原始碼裡 -->`,
  },
  title: {
    short: '寫 8～60 個字的標題，包含品牌名稱和你提供什麼。',
    why: '網頁標題是 AI 和搜尋引擎判斷「這頁在講什麼」的第一個線索，也是搜尋結果裡最顯眼的那行字。',
    wordpress: [
      '到「設定 → 一般」填好網站標題與標語。',
      '裝 Yoast SEO 或 Rank Math，在首頁的編輯畫面下方填「SEO 標題」。',
      '寫法建議：品牌名｜你做什麼｜地區，例如「小島咖啡｜自家烘焙咖啡豆｜台北大安」。',
    ],
    engineer: `<title>品牌名｜主要服務｜地區</title>`,
  },
  description: {
    short: '寫 50～120 個字：你是誰、提供什麼、適合誰。',
    why: '網頁描述是一段給 AI 和搜尋引擎看的自我介紹。寫清楚你是誰、提供什麼、在哪裡，AI 比較容易正確引用你。',
    wordpress: [
      '在 Yoast SEO 或 Rank Math 的「Meta 描述」欄位填寫。',
      '寫 50～120 個字：你是誰、提供什麼、適合誰、在哪裡。',
    ],
    engineer: `<meta name="description" content="台北大安的自家烘焙咖啡豆專賣店，每週新鮮烘焙，提供單品豆與掛耳包宅配。">`,
  },
  jsonLd: {
    short: '加上 JSON-LD，標明店名、網址、地址等資料，並確認格式正確。',
    why: '結構化資料是用 AI 看得懂的格式，告訴它「這是一家店、地址在哪、營業時間、聯絡方式」。少了它，AI 只能靠猜。',
    wordpress: [
      'Yoast SEO、Rank Math 都會自動產生基本的結構化資料，先確認外掛有開。',
      '在外掛設定裡選「組織」或「個人」，填好名稱、Logo、社群連結。',
      '實體店家可以加裝「Local Business」相關設定，填地址與營業時間。',
    ],
    engineer: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "name": "小島咖啡",
  "url": "https://你的網域/",
  "telephone": "+886-2-1234-5678",
  "address": { "@type": "PostalAddress", "addressLocality": "台北市", "addressCountry": "TW" }
}
</script>`,
  },
  lang: {
    short: '把 <html> 的 lang 改成 zh-Hant-TW。',
    why: '網站語系告訴 AI「這個網站是給誰看的」。內容是繁體中文、卻標成英文或簡體，AI 可能用錯的語言理解或推薦你。',
    wordpress: [
      '到「設定 → 一般 → 網站介面語言」，選「繁體中文」。',
      '如果佈景主題寫死了 lang="en"，請工程師改 header.php 的 <html> 標籤。',
    ],
    engineer: `<html lang="zh-Hant-TW">`,
  },
  headings: {
    short: '一頁只留一個 H1 講主題，各段落標題用 H2。',
    why: '標題階層像書的目錄。一頁一個 H1 講主題，H2 分段落，AI 才抓得到重點。',
    wordpress: [
      '在區塊編輯器裡，首頁最大的那行標題設成「標題 1（H1）」，其他段落標題用「標題 2」。',
      '不要為了字大就把一般文字設成標題，字體大小用樣式調。',
    ],
    engineer: `<h1>小島咖啡｜自家烘焙咖啡豆</h1>
<h2>本週新豆</h2>
<h2>門市資訊</h2>`,
  },
  canonical: {
    short: '加上 canonical，指向這一頁自己的正式網址。',
    why: '同一頁常有好幾個網址（有沒有 www、有沒有追蹤參數）。canonical 告訴 AI 哪一個才是正本，避免分數被拆散。',
    wordpress: ['Yoast SEO、Rank Math 會自動加上 canonical，確認外掛有啟用即可。'],
    engineer: `<link rel="canonical" href="https://你的網域/">`,
  },
  openGraph: {
    short: '補齊分享用的標題、描述和圖片。',
    why: '分享到 LINE、Facebook 時顯示的標題、描述、圖片就是 Open Graph。有些 AI 工具也會參考它來理解頁面。',
    wordpress: [
      '在 Yoast SEO 的「社群」分頁，或 Rank Math 的「社群媒體」設定，上傳預設分享圖片（建議 1200×630）。',
    ],
    engineer: `<meta property="og:title" content="小島咖啡｜自家烘焙咖啡豆">
<meta property="og:description" content="每週新鮮烘焙，單品豆與掛耳包宅配。">
<meta property="og:image" content="https://你的網域/og.jpg">`,
  },
  sitemap: {
    short: '產生 sitemap，並把網址寫進 robots.txt。',
    why: '網站地圖是一份「我有哪些頁面」的清單，幫爬蟲更快找到你所有的頁面。',
    wordpress: [
      'WordPress 5.5 以後內建 /wp-sitemap.xml；Yoast 會改成 /sitemap_index.xml。',
      '把網站地圖網址寫進 robots.txt 的「Sitemap:」那一行，並提交到 Google Search Console。',
    ],
    engineer: `# robots.txt 最後加一行
Sitemap: https://你的網域/sitemap.xml`,
  },
  llmsTxt: {
    short: '在網站根目錄放一份 llms.txt，簡介網站和重要頁面。',
    why: 'llms.txt 是給 AI 看的網站簡介，用條列方式說明網站有哪些重要內容。目前還在提案階段，不是每家 AI 都會讀，但加了不吃虧。',
    wordpress: [
      '可以用支援 llms.txt 的外掛產生，或請工程師上傳一個純文字檔到網站根目錄。',
      '內容寫：品牌一句話介紹、主要服務頁連結、聯絡方式。',
    ],
    engineer: `# 小島咖啡
> 台北大安的自家烘焙咖啡豆專賣店。

## 主要頁面
- [本週新豆](https://你的網域/beans)：每週更新的單品豆
- [門市資訊](https://你的網域/store)：地址與營業時間`,
  },
}
