// 核心檢查邏輯：純函式，不連網。後端抓完資料丟進來，示範模式丟假資料進來。
import { parse, type HTMLElement } from 'node-html-parser'
import type { AnalyzeInput, CheckId, CheckResult, CheckStatus, Impact, Report } from './types'
import { AI_BOTS, isBlocked } from './robots'

const META: Record<CheckId, { label: string; weight: number; impact: Impact }> = {
  robots: { label: 'AI 爬蟲有沒有被擋', weight: 15, impact: 'high' },
  noJsText: { label: '不靠 JavaScript 也看得到文字', weight: 15, impact: 'high' },
  title: { label: '網頁標題', weight: 10, impact: 'high' },
  description: { label: '網頁描述', weight: 10, impact: 'high' },
  jsonLd: { label: '結構化資料（JSON-LD）', weight: 10, impact: 'medium' },
  lang: { label: '網站語系', weight: 8, impact: 'medium' },
  headings: { label: '標題階層（H1／H2）', weight: 8, impact: 'medium' },
  canonical: { label: '標準網址（canonical）', weight: 6, impact: 'low' },
  openGraph: { label: '分享預覽（Open Graph）', weight: 6, impact: 'low' },
  sitemap: { label: '網站地圖（sitemap）', weight: 6, impact: 'low' },
  llmsTxt: { label: 'llms.txt', weight: 6, impact: 'low' },
}

export const CHECK_ORDER = Object.keys(META) as CheckId[]
export const CHECK_LABELS: Record<CheckId, string> = Object.fromEntries(
  CHECK_ORDER.map((id) => [id, META[id].label]),
) as Record<CheckId, string>

function result(id: CheckId, status: CheckStatus, found: string): CheckResult {
  const { label, weight, impact } = META[id]
  const score = status === 'pass' ? weight : status === 'warn' ? Math.round(weight / 2) : 0
  return { id, label, status, impact, found, weight, score }
}

/** 字數（中文一字算一個） */
function len(s: string) {
  return [...s].length
}

function clip(s: string, max = 80) {
  const chars = [...s]
  return chars.length > max ? chars.slice(0, max).join('') + '…' : s
}

function meta(root: HTMLElement, attr: 'name' | 'property', value: string) {
  const el = root.querySelectorAll('meta').find((m) => (m.getAttribute(attr) || '').toLowerCase() === value)
  return (el?.getAttribute('content') || '').trim()
}

function visibleText(root: HTMLElement): string {
  const body = root.querySelector('body') || root
  const clone = parse(body.toString())
  clone.querySelectorAll('script, style, noscript, template, svg').forEach((el) => el.remove())
  return clone.textContent.replace(/\s+/g, ' ').trim()
}

function checkTitle(root: HTMLElement) {
  // SVG 圖示裡的 <title> 是圖片說明，不是網頁標題
  const el = root.querySelectorAll('title').find((t) => !t.closest('svg'))
  const title = (el?.textContent || '').replace(/\s+/g, ' ').trim()
  if (!title) return result('title', 'fail', '找不到 <title>')
  const n = len(title)
  if (n < 8) return result('title', 'warn', `「${clip(title)}」只有 ${n} 個字，太短`)
  if (n > 60) return result('title', 'warn', `「${clip(title)}」有 ${n} 個字，太長會被截斷`)
  return result('title', 'pass', `「${clip(title)}」（${n} 字）`)
}

function checkDescription(root: HTMLElement) {
  const d = meta(root, 'name', 'description')
  if (!d) return result('description', 'fail', '找不到 meta description')
  const n = len(d)
  if (n < 30) return result('description', 'warn', `只有 ${n} 個字：「${clip(d)}」`)
  if (n > 160) return result('description', 'warn', `有 ${n} 個字，太長會被截斷`)
  return result('description', 'pass', `「${clip(d)}」（${n} 字）`)
}

// 繁簡寫法不同的常用字，兩邊依序對應；只用來判斷內容偏繁體還是簡體
const TRADITIONAL = new Set('們這為國時會說學對開關點現發經頁網與實機電話務業產價請購運費員訂單預約場設計資訊聯絡歡')
const SIMPLIFIED = new Set('们这为国时会说学对开关点现发经页网与实机电话务业产价请购运费员订单预约场设计资讯联络欢')

function chineseScript(text: string): 'traditional' | 'simplified' | 'unknown' {
  let t = 0
  let s = 0
  for (const ch of text) {
    if (TRADITIONAL.has(ch)) t++
    else if (SIMPLIFIED.has(ch)) s++
  }
  return t > s ? 'traditional' : s > t ? 'simplified' : 'unknown'
}

function checkLang(root: HTMLElement, text: string) {
  const lang = (root.querySelector('html')?.getAttribute('lang') || '').trim()
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length
  const latin = (text.match(/[A-Za-z]/g) || []).length
  // 不算「・」和「ー」，中文網站也會拿來當分隔符號
  const kana = (text.match(/[\u3041-\u3096\u30a1-\u30fa]/g) || []).length
  // 以網站自己的標示為準，內容明顯矛盾才推翻：
  // 標 ja 的頁面漢字可能很多，只要有假名就算日文；標 zh 的頁面可能夾日文（如日語教室），假名比漢字多才算日文
  const mostlyJapanese = /^ja\b/i.test(lang)
    ? kana > 0
    : kana > 20 && kana >= cjk * (/^zh\b/i.test(lang) ? 1 : 0.15)
  const mostlyChinese = !mostlyJapanese && cjk > 50 && cjk >= latin / 3
  const l = lang.toLowerCase()

  if (!lang) return result('lang', 'fail', '<html> 沒有 lang 屬性')
  if (mostlyJapanese) {
    if (/^ja\b/.test(l)) return result('lang', 'pass', `lang="${lang}"，跟內容相符`)
    return result('lang', 'fail', `內容看起來是日文，但 lang="${lang}"`)
  }
  if (mostlyChinese) {
    const script = chineseScript(text)
    if (/^zh-(tw|hk|mo|hant)/.test(l)) {
      if (script === 'simplified') return result('lang', 'warn', `lang="${lang}" 是繁體中文，內容看起來是簡體`)
      return result('lang', 'pass', `lang="${lang}"，跟內容相符`)
    }
    if (/^zh-(cn|hans|sg)/.test(l)) {
      if (script === 'simplified') return result('lang', 'pass', `lang="${lang}"，跟內容相符`)
      return result('lang', 'warn', `lang="${lang}" 是簡體中文，${script === 'traditional' ? '內容看起來是繁體' : '請確認內容是不是繁體'}`)
    }
    if (l === 'zh') return result('lang', 'warn', `lang="zh" 沒有標明繁體或簡體`)
    if (l.startsWith('zh_')) return result('lang', 'fail', `lang="${lang}" 格式不對，要用連字號「-」，不是底線「_」，例如 zh-TW`)
    return result('lang', 'fail', `內容是中文，但 lang="${lang}"`)
  }
  return result('lang', 'pass', `lang="${lang}"`)
}

function checkCanonical(root: HTMLElement, finalUrl: string) {
  const link = root.querySelectorAll('link').find((l) => (l.getAttribute('rel') || '').toLowerCase() === 'canonical')
  const href = (link?.getAttribute('href') || '').trim()
  if (!href) return result('canonical', 'fail', '找不到 <link rel="canonical">')
  try {
    const c = new URL(href, finalUrl)
    if (c.hostname.replace(/^www\./, '') !== new URL(finalUrl).hostname.replace(/^www\./, '')) {
      return result('canonical', 'warn', `指向別的網域：${clip(c.href)}`)
    }
    return result('canonical', 'pass', clip(c.href))
  } catch {
    return result('canonical', 'warn', `網址格式不正確：${clip(href)}`)
  }
}

function checkOpenGraph(root: HTMLElement) {
  const keys = ['og:title', 'og:description', 'og:image']
  const missing = keys.filter((k) => !meta(root, 'property', k))
  if (missing.length === 0) return result('openGraph', 'pass', 'og:title、og:description、og:image 都有')
  if (missing.length === keys.length) return result('openGraph', 'fail', '沒有 Open Graph 標籤')
  return result('openGraph', 'warn', `缺少 ${missing.join('、')}`)
}

function collectTypes(node: unknown, out: Set<string>) {
  if (Array.isArray(node)) return node.forEach((n) => collectTypes(n, out))
  if (node && typeof node === 'object') {
    const obj = node as Record<string, unknown>
    const t = obj['@type']
    if (typeof t === 'string') out.add(t)
    if (Array.isArray(t)) t.forEach((x) => typeof x === 'string' && out.add(x))
    if (obj['@graph']) collectTypes(obj['@graph'], out)
  }
}

function checkJsonLd(root: HTMLElement) {
  const scripts = root
    .querySelectorAll('script')
    .filter((s) => (s.getAttribute('type') || '').toLowerCase() === 'application/ld+json')
  if (!scripts.length) return result('jsonLd', 'fail', '沒有 JSON-LD 結構化資料')
  const types = new Set<string>()
  let broken = 0
  for (const s of scripts) {
    try {
      collectTypes(JSON.parse(s.textContent), types)
    } catch {
      broken++
    }
  }
  if (broken && !types.size) return result('jsonLd', 'fail', `有 ${broken} 段 JSON-LD 格式錯誤，AI 讀不懂`)
  const list = [...types].slice(0, 5).join('、') || '（沒有 @type）'
  if (broken) return result('jsonLd', 'warn', `找到 ${list}，但有 ${broken} 段格式錯誤`)
  if (!types.size) return result('jsonLd', 'warn', 'JSON-LD 沒有標明 @type')
  return result('jsonLd', 'pass', `找到 ${list}`)
}

function checkHeadings(root: HTMLElement) {
  const h1 = root.querySelectorAll('h1').length
  const h2 = root.querySelectorAll('h2').length
  if (h1 === 0) return result('headings', 'fail', `沒有 H1（H2 有 ${h2} 個）`)
  if (h1 > 1) return result('headings', 'warn', `有 ${h1} 個 H1，主題不明確`)
  if (h2 === 0) return result('headings', 'warn', '有 1 個 H1，但沒有 H2 分段')
  return result('headings', 'pass', `1 個 H1、${h2} 個 H2`)
}

function checkNoJsText(root: HTMLElement, text: string) {
  const n = len(text)
  const hasEmptyApp = /<div[^>]+id=["'](app|root|__next|__nuxt)["'][^>]*>\s*<\/div>/i.test(root.toString())
  if (n < 80) {
    return result('noJsText', 'fail', `不執行 JavaScript 只看到 ${n} 個字${hasEmptyApp ? '，頁面內容是 JavaScript 產生的' : ''}`)
  }
  if (n < 300) return result('noJsText', 'warn', `不執行 JavaScript 只看到 ${n} 個字，內容偏少`)
  return result('noJsText', 'pass', `不執行 JavaScript 看得到約 ${n} 個字`)
}

/** 哪些 meta 要求不要收錄這一頁；name="robots" 對所有爬蟲有效，也可以指名單一爬蟲。none 等於 noindex, nofollow */
function noindexTargets(root: HTMLElement): string[] {
  const names = ['robots', ...AI_BOTS.filter((b) => b.kind === 'search').map((b) => b.name.toLowerCase())]
  const hits = root
    .querySelectorAll('meta')
    .filter((m) => (m.getAttribute('content') || '').toLowerCase().split(',').some((v) => ['noindex', 'none'].includes(v.trim())))
    .map((m) => (m.getAttribute('name') || '').trim().toLowerCase())
  return names.filter((n) => hits.includes(n))
}

function checkRobots(root: HTMLElement, input: AnalyzeInput) {
  const noindex = noindexTargets(root)
  if (noindex.length) {
    return result('robots', 'fail', `網頁設了 noindex（${noindex.map((n) => `meta name="${n}"`).join('、')}），要求搜尋引擎不要收錄這一頁`)
  }
  const r = input.robots
  if (!r || r.status === 404 || r.status === 410) {
    return result('robots', 'pass', '沒有 robots.txt，代表沒擋任何爬蟲（建議還是加一份）')
  }
  if (r.status === 0) return result('robots', 'warn', 'robots.txt 讀取失敗（逾時或連線中斷），無法判斷有沒有擋爬蟲')
  if (r.status >= 400) return result('robots', 'warn', `robots.txt 回應 ${r.status}，爬蟲可能讀不到`)
  if (/^\s*</.test(r.body)) return result('robots', 'warn', 'robots.txt 回傳的是網頁，不是文字檔')

  const blocked = AI_BOTS.filter((b) => isBlocked(r.body, b.name))
  const blockedSearch = blocked.filter((b) => b.kind === 'search')
  if (blockedSearch.length) {
    return result('robots', 'fail', `擋住了 ${blockedSearch.map((b) => `${b.name}（${b.owner}）`).join('、')}`)
  }
  if (blocked.length) {
    return result('robots', 'warn', `只擋訓練用爬蟲：${blocked.map((b) => b.name).join('、')}，AI 搜尋不受影響`)
  }
  return result('robots', 'pass', '主要的搜尋與 AI 爬蟲都沒有被擋')
}

function checkSitemap(input: AnalyzeInput) {
  if (input.sitemapUrl && input.brokenSitemapUrl) {
    return result('sitemap', 'warn', `找到 ${clip(input.sitemapUrl)}，但 robots.txt 寫的 Sitemap 打不開，或不是 sitemap：${clip(input.brokenSitemapUrl)}`)
  }
  if (input.sitemapUrl) return result('sitemap', 'pass', `找到 ${clip(input.sitemapUrl)}`)
  if (input.sitemapFetchFailed) {
    return result('sitemap', 'warn', `robots.txt 寫的 Sitemap 讀取失敗（逾時或連線中斷），無法判斷：${clip(input.brokenSitemapUrl || '')}`)
  }
  if (input.brokenSitemapUrl) {
    return result('sitemap', 'fail', `robots.txt 寫的 Sitemap 打不開，或不是 sitemap：${clip(input.brokenSitemapUrl)}`)
  }
  if (input.robots?.status === 0) return result('sitemap', 'fail', 'robots.txt 讀取失敗，常見位置也找不到 sitemap')
  return result('sitemap', 'fail', 'robots.txt 沒寫 Sitemap，常見位置也找不到')
}

function checkLlms(input: AnalyzeInput) {
  const l = input.llms
  if (l?.status === 0) return result('llmsTxt', 'warn', '/llms.txt 讀取失敗（逾時或連線中斷），無法判斷')
  if (!l || l.status !== 200) return result('llmsTxt', 'warn', '沒有 /llms.txt')
  if (/^\s*</.test(l.body)) return result('llmsTxt', 'warn', '/llms.txt 回傳的是網頁，不是文字檔')
  const firstLine = l.body.split(/\r?\n/).find((x) => x.trim()) || ''
  return result('llmsTxt', 'pass', `有 /llms.txt：「${clip(firstLine.trim(), 40)}」`)
}

const IMPACT_RANK: Record<Impact, number> = { high: 3, medium: 2, low: 1 }

export function pickTopFixes(checks: CheckResult[], n = 3): CheckId[] {
  return checks
    .filter((c) => c.status !== 'pass')
    .sort((a, b) => {
      const lostA = a.weight - a.score
      const lostB = b.weight - b.score
      if (lostB !== lostA) return lostB - lostA
      return IMPACT_RANK[b.impact] - IMPACT_RANK[a.impact]
    })
    .slice(0, n)
    .map((c) => c.id)
}

export function analyze(input: AnalyzeInput): Report {
  const root = parse(input.html, { comment: false })
  const text = visibleText(root)

  const checks: CheckResult[] = [
    checkRobots(root, input),
    checkNoJsText(root, text),
    checkTitle(root),
    checkDescription(root),
    checkJsonLd(root),
    checkLang(root, text),
    checkHeadings(root),
    checkCanonical(root, input.finalUrl),
    checkOpenGraph(root),
    checkSitemap(input),
    checkLlms(input),
  ]

  return {
    inputUrl: input.inputUrl,
    finalUrl: input.finalUrl,
    checkedAt: (input.now || new Date()).toISOString(),
    score: checks.reduce((s, c) => s + c.score, 0),
    checks,
    topFixes: pickTopFixes(checks),
    demo: !!input.demo,
    truncated: !!input.truncated,
  }
}
