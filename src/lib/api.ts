import type { ApiError, ApiErrorCode, Report } from '../../shared/types'

export class ClientError extends Error {
  constructor(
    public code: ApiErrorCode | 'NETWORK' | 'NO_API',
    message: string,
    public retryAfter?: number,
  ) {
    super(message)
  }
}

export async function requestCheck(url: string, signal?: AbortSignal): Promise<Report> {
  let res: Response
  try {
    res = await fetch('/api/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new ClientError('TIMEOUT', '檢查超過 20 秒，網站可能太慢或暫時打不開')
    throw new ClientError('NETWORK', '網路連線中斷，請確認網路後再試一次')
  }

  const text = await res.text()
  let data: unknown = null
  try {
    data = JSON.parse(text)
  } catch {
    // 本機只跑 vite、沒有跑 netlify dev 時，/api/check 會回 404，或 200 的 HTML 首頁。
    // 其他狀態碼的 HTML（例如部署後平台回的 502）當成伺服器錯誤，不誤報成「沒有啟動」
    if (res.status === 404 || (res.ok && /^\s*</.test(text))) {
      throw new ClientError('NO_API', '檢查服務沒有啟動（本機請用 netlify dev），可以先用示範資料體驗')
    }
  }

  if (res.status === 429) {
    const retry = Number(res.headers.get('Retry-After')) || (data as ApiError | null)?.retryAfter || 60
    throw new ClientError('RATE_LIMITED', '檢查太頻繁了，請稍等一下再試', retry)
  }
  if (!res.ok) {
    const err = data as ApiError | null
    throw new ClientError(err?.error || 'SERVER_ERROR', err?.message || '檢查時發生問題，請稍後再試', err?.retryAfter)
  }
  return data as Report
}
