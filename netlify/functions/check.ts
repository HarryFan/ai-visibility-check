// POST /api/check  { "url": "https://example.com" }
// 回傳 Report；錯誤時回傳 { error, message, retryAfter? }
import type { Config, Context } from '@netlify/functions'
import { runCheck } from '../../server/runCheck'
import { CheckError } from '../../server/ssrf'
import { createRateLimiter } from '../../server/rateLimit'
import type { ApiError } from '../../shared/types'

const LIMIT_PER_MINUTE = 5
const limiter = createRateLimiter(LIMIT_PER_MINUTE, 60_000)

const STATUS: Record<CheckError['code'], number> = {
  INVALID_URL: 400,
  BLOCKED_HOST: 400,
  TIMEOUT: 504,
  UNREACHABLE: 502,
  TOO_MANY_REDIRECTS: 502,
  NOT_HTML: 422,
  TOO_COMPLEX: 422,
  HTTP_ERROR: 502,
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  })
}

export default async (req: Request, context: Context) => {
  if (req.method !== 'POST') {
    return json({ error: 'INVALID_URL', message: '請用 POST 送出網址' } satisfies ApiError, 405)
  }

  const gate = limiter(context.ip || 'unknown')
  if (!gate.ok) {
    return json(
      { error: 'RATE_LIMITED', message: '檢查太頻繁了，請稍等一下再試', retryAfter: gate.retryAfter } satisfies ApiError,
      429,
      { 'Retry-After': String(gate.retryAfter) },
    )
  }

  let url: unknown
  try {
    url = ((await req.json()) as { url?: unknown }).url
  } catch {
    url = undefined
  }
  if (typeof url !== 'string' || url.length > 2048) {
    return json({ error: 'INVALID_URL', message: '請輸入網址' } satisfies ApiError, 400)
  }

  try {
    const report = await runCheck(url.trim())
    return json(report)
  } catch (err) {
    if (err instanceof CheckError) {
      return json({ error: err.code, message: err.message } satisfies ApiError, STATUS[err.code])
    }
    // 不把內部錯誤細節回給使用者
    console.error('[check] unexpected', err)
    return json({ error: 'SERVER_ERROR', message: '檢查時發生問題，請稍後再試' } satisfies ApiError, 500)
  }
}

export const config: Config = {
  path: '/api/check',
  // 平台層限流：同一個 IP 每 60 秒最多 5 次，超過由 Netlify 直接回 429
  rateLimit: {
    windowLimit: 5, // Netlify 用靜態分析讀這段，必須寫字面值
    windowSize: 60,
    aggregateBy: ['ip', 'domain'],
  },
}
