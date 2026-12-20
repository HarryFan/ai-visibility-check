// 一次健檢：抓首頁，再到同一個網站抓 robots.txt、llms.txt、sitemap，最後交給 analyze()。
// 只抓首頁與這幾個固定檔案，不會爬整個網站。
import { analyze } from '../shared/analyze'
import { parseRobots } from '../shared/robots'
import type { FetchedText, Report } from '../shared/types'
import { CheckError } from './ssrf'
import { safeFetch, type SafeFetchResult } from './safeFetch'

type Fetcher = typeof safeFetch

async function fetchSmall(fetcher: Fetcher, url: string): Promise<SafeFetchResult | null> {
  try {
    return await fetcher(url, { timeoutMs: 4000, maxBytes: 200_000, maxRedirects: 2 })
  } catch {
    return null
  }
}

function toText(r: SafeFetchResult | null): FetchedText | null {
  return r ? { status: r.status, body: r.body, contentType: r.contentType } : null
}

function looksLikeSitemap(r: SafeFetchResult | null) {
  return !!r && r.status === 200 && /<(urlset|sitemapindex)[\s>]/i.test(r.body.slice(0, 5000))
}

export async function runCheck(inputUrl: string, fetcher: Fetcher = safeFetch): Promise<Report> {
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

  let sitemapUrl: string | null = null
  const declared = robots && robots.status === 200 ? parseRobots(robots.body).sitemaps : []
  if (declared.length) {
    sitemapUrl = declared[0]
  } else {
    const candidates = ['/sitemap.xml', '/sitemap_index.xml', '/wp-sitemap.xml']
    const found = await Promise.all(candidates.map((p) => fetchSmall(fetcher, origin + p)))
    const i = found.findIndex(looksLikeSitemap)
    if (i >= 0) sitemapUrl = origin + candidates[i]
  }

  return analyze({
    inputUrl,
    finalUrl: page.finalUrl,
    html: page.body,
    robots: toText(robots),
    llms: toText(llms),
    sitemapUrl,
    truncated: page.truncated,
  })
}
