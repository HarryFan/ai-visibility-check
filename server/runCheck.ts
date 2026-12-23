// 一次健檢：抓輸入的那一頁，再到同一個網站抓 robots.txt、llms.txt、sitemap，最後交給 analyze()（有時限）。
// 只抓那一頁、這幾個檔案與 robots.txt 宣告的 sitemap（最多 3 個），不會爬整個網站。
import { parseRobots } from '../shared/robots'
import type { AnalyzeInput, FetchedText, Report } from '../shared/types'
import { ANALYZE_LIMIT_MS, analyzeWithLimit } from './analyzeWithLimit'
import { CheckError } from './ssrf'
import { safeFetch, type SafeFetchResult } from './safeFetch'

type Fetcher = typeof safeFetch

async function fetchSmall(fetcher: Fetcher, url: string, timeoutMs = 4000): Promise<SafeFetchResult | null> {
  try {
    return await fetcher(url, { timeoutMs, maxBytes: 200_000, maxRedirects: 2 })
  } catch {
    return null
  }
}

/** 抓取失敗記成 status 0，跟「檔案不存在（404）」分開 */
function toText(r: SafeFetchResult | null): FetchedText {
  return r ? { status: r.status, body: r.body, contentType: r.contentType } : { status: 0, body: '', contentType: '' }
}

function looksLikeSitemap(r: SafeFetchResult | null) {
  return !!r && r.status === 200 && /<(\w+:)?(urlset|sitemapindex)[\s>]/i.test(r.body.slice(0, 5000))
}

/** robots.txt 宣告的 sitemap 另外可以是 .gz、RSS／Atom 或純文字網址清單 */
function isDeclaredSitemap(r: SafeFetchResult | null) {
  if (!r || r.status !== 200) return false
  const gzip = /\.gz$/i.test(new URL(r.finalUrl).pathname) && !/^\s*</.test(r.body)
  return looksLikeSitemap(r) || gzip || /<(rss|feed)[\s>]/i.test(r.body.slice(0, 5000)) || /^\s*https?:\/\//i.test(r.body)
}

function resolveUrl(href: string, base: string): string {
  try {
    return new URL(href, base).href
  } catch {
    return href
  }
}

export async function runCheck(
  inputUrl: string,
  fetcher: Fetcher = safeFetch,
  analyzeLimitMs = ANALYZE_LIMIT_MS,
): Promise<Report> {
  const page = await fetcher(inputUrl)
  if (page.status >= 400) {
    throw new CheckError('HTTP_ERROR', `網站回應錯誤代碼 ${page.status}`)
  }
  if (page.contentType && !/html/i.test(page.contentType)) {
    throw new CheckError('NOT_HTML', '這個網址不是網頁（可能是圖片或檔案）')
  }

  const origin = new URL(page.finalUrl).origin
  const [robots, llms] = await Promise.all([
    fetchSmall(fetcher, `${origin}/robots.txt`),
    fetchSmall(fetcher, `${origin}/llms.txt`),
  ])

  const findCommonSitemap = async (timeoutMs?: number) => {
    const urls = ['/sitemap.xml', '/sitemap_index.xml', '/wp-sitemap.xml'].map((p) => origin + p)
    const found = await Promise.all(urls.map((u) => fetchSmall(fetcher, u, timeoutMs)))
    return urls[found.findIndex(looksLikeSitemap)] ?? null
  }

  let sitemapUrl: string | null = null
  let brokenSitemapUrl: string | null = null
  let sitemapFetchFailed = false
  const declared = robots && robots.status === 200 ? parseRobots(robots.body).sitemaps : []
  if (declared.length) {
    // 只驗前 3 個，其中一個能用就算有
    const urls = declared.slice(0, 3).map((u) => resolveUrl(u, origin))
    const found = await Promise.all(urls.map((u) => fetchSmall(fetcher, u)))
    const i = found.findIndex(isDeclaredSitemap)
    if (i >= 0) sitemapUrl = urls[i]
    else {
      // 有任何一個沒抓到，就不能斷定「打不開」
      const failed = found.indexOf(null)
      sitemapFetchFailed = failed >= 0
      brokenSitemapUrl = urls[Math.max(failed, 0)]
      // 確定失效才改找常見位置；時限縮短，整次檢查才不會超過前端的 20 秒
      if (!sitemapFetchFailed) sitemapUrl = await findCommonSitemap(2500)
    }
  } else {
    sitemapUrl = await findCommonSitemap()
  }

  const input: AnalyzeInput = {
    inputUrl,
    finalUrl: page.finalUrl,
    html: page.body,
    robots: toText(robots),
    llms: toText(llms),
    sitemapUrl,
    brokenSitemapUrl,
    sitemapFetchFailed,
    truncated: page.truncated,
  }
  return analyzeWithLimit(input, analyzeLimitMs)
}
