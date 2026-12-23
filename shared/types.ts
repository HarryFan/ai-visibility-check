// 前後端共用的型別。後端產出 Report，前端只負責顯示。

export type CheckStatus = 'pass' | 'warn' | 'fail'
export type Impact = 'high' | 'medium' | 'low'

export type CheckId =
  | 'robots'
  | 'noJsText'
  | 'title'
  | 'description'
  | 'jsonLd'
  | 'lang'
  | 'headings'
  | 'canonical'
  | 'openGraph'
  | 'sitemap'
  | 'llmsTxt'

export interface CheckResult {
  id: CheckId
  label: string
  status: CheckStatus
  impact: Impact
  /** 這次實際看到什麼（純文字，前端一律當文字顯示） */
  found: string
  /** 這項滿分幾分 */
  weight: number
  /** 這次拿到幾分 */
  score: number
}

export interface Report {
  /** 使用者輸入的網址 */
  inputUrl: string
  /** 轉址後實際檢查的網址 */
  finalUrl: string
  checkedAt: string
  score: number
  checks: CheckResult[]
  /** 依影響大小排好的「先改這三項」 */
  topFixes: CheckId[]
  /** true = 示範資料，畫面必須標示 */
  demo: boolean
  /** 網頁太大只讀了前段 */
  truncated: boolean
}

export interface FetchedText {
  /** HTTP 狀態碼；0 = 逾時或連線失敗，不知道檔案存不存在（跟 404 不同） */
  status: number
  body: string
  contentType: string
}

/** 交給 analyze() 的原始資料，後端抓、示範模式用假資料 */
export interface AnalyzeInput {
  inputUrl: string
  finalUrl: string
  html: string
  robots: FetchedText | null
  llms: FetchedText | null
  /** 有找到的 sitemap 網址，沒有就 null */
  sitemapUrl: string | null
  /** robots.txt 有寫 Sitemap，但打不開或不是 sitemap；跟 sitemapUrl 同時有值 = 在常見位置另外找到 */
  brokenSitemapUrl?: string | null
  /** brokenSitemapUrl 是因為逾時或連線失敗，不知道能不能用 */
  sitemapFetchFailed?: boolean
  truncated?: boolean
  demo?: boolean
  now?: Date
}

export type ApiErrorCode =
  | 'INVALID_URL'
  | 'BLOCKED_HOST'
  | 'TIMEOUT'
  | 'UNREACHABLE'
  | 'TOO_MANY_REDIRECTS'
  | 'NOT_HTML'
  | 'TOO_COMPLEX'
  | 'HTTP_ERROR'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR'

export interface ApiError {
  error: ApiErrorCode
  message: string
  retryAfter?: number
}
