// 前端只做「格式檢查與提示」，真正的安全檢查在後端（前端的限制使用者都能繞過）。
export type UrlCheck = { ok: true; url: string } | { ok: false; message: string }

export function normalizeUrl(raw: string): UrlCheck {
  const input = raw.trim()
  if (!input) return { ok: false, message: '請輸入網址，例如 www.你的網站.com.tw' }
  if (/\s/.test(input)) return { ok: false, message: '網址中間不能有空白，請檢查是不是多打了空格' }
  if (/^[a-z][a-z0-9+.-]*:/i.test(input) && !/^https?:\/\//i.test(input)) {
    return { ok: false, message: '只支援 http:// 或 https:// 開頭的網址' }
  }
  const withScheme = /^https?:\/\//i.test(input) ? input : `https://${input}`
  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    return { ok: false, message: '網址格式不正確，請從瀏覽器網址列直接複製貼上' }
  }
  const host = url.hostname.replace(/\.$/, '')
  if (!host.includes('.') && host !== 'localhost') {
    return { ok: false, message: `「${host}」少了網域結尾，例如 ${host}.com 或 ${host}.com.tw` }
  }
  return { ok: true, url: url.href }
}
