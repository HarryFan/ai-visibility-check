// 安全抓網頁：每一次轉址都重新檢查網址，連線時檢查 IP，限制時間、大小、轉址次數。
import http from 'node:http'
import https from 'node:https'
import { CheckError, safeLookup, validateUrl } from './ssrf'

export interface SafeFetchOptions {
  timeoutMs?: number
  maxBytes?: number
  maxRedirects?: number
}

export interface SafeFetchResult {
  status: number
  finalUrl: string
  contentType: string
  body: string
  truncated: boolean
}

const USER_AGENT = 'AIVisibilityCheck/0.1 (+MVP; homepage only)'

function requestOnce(url: URL, timeoutMs: number, maxBytes: number) {
  return new Promise<{ status: number; location?: string; contentType: string; body: string; truncated: boolean }>(
    (resolve, reject) => {
      const lib = url.protocol === 'https:' ? https : http
      const req = lib.request(
        url,
        {
          method: 'GET',
          lookup: safeLookup as never,
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,text/plain,application/xml;q=0.9,*/*;q=0.5',
            'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.5',
          },
        },
        (res) => {
          const status = res.statusCode || 0
          const contentType = String(res.headers['content-type'] || '')
          if (status >= 300 && status < 400 && res.headers.location) {
            res.destroy() // 轉址回應的內文不讀，直接斷開，避免被塞大量資料
            return resolve({ status, location: res.headers.location, contentType, body: '', truncated: false })
          }
          const chunks: Buffer[] = []
          let size = 0
          let truncated = false
          res.on('data', (chunk: Buffer) => {
            if (truncated) return
            size += chunk.length
            if (size > maxBytes) {
              chunks.push(chunk.subarray(0, chunk.length - (size - maxBytes)))
              truncated = true
              res.destroy()
              resolve({ status, contentType, body: Buffer.concat(chunks).toString('utf8'), truncated })
              return
            }
            chunks.push(chunk)
          })
          res.on('end', () => resolve({ status, contentType, body: Buffer.concat(chunks).toString('utf8'), truncated }))
          res.on('error', (err) => reject(err instanceof CheckError ? err : new CheckError('UNREACHABLE', '讀取網站時中斷')))
        },
      )
      // 硬性總時限：就算對方一個位元組一個位元組慢慢送，時間到也會切斷
      const timer = setTimeout(() => req.destroy(new CheckError('TIMEOUT', '網站太久沒有回應')), timeoutMs)
      req.on('close', () => clearTimeout(timer))
      req.on('error', (err: Error & { code?: string }) => {
        clearTimeout(timer)
        if (err instanceof CheckError) return reject(err)
        reject(new CheckError('UNREACHABLE', '連不上這個網站，請確認網址是否正確'))
      })
      req.end()
    },
  )
}

export async function safeFetch(rawUrl: string, opts: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const { timeoutMs = 8000, maxBytes = 1_500_000, maxRedirects = 3 } = opts
  let url = validateUrl(rawUrl)
  const deadline = Date.now() + timeoutMs

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) throw new CheckError('TIMEOUT', '網站太久沒有回應')
    const res = await requestOnce(url, remaining, maxBytes)
    if (res.location) {
      url = validateUrl(new URL(res.location, url).href)
      continue
    }
    return { status: res.status, finalUrl: url.href, contentType: res.contentType, body: res.body, truncated: res.truncated }
  }
  throw new CheckError('TOO_MANY_REDIRECTS', `轉址超過 ${maxRedirects} 次`)
}
