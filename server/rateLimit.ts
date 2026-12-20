// 備援限流：同一個 IP 每分鐘最多 N 次。
// 正式防線是 netlify/functions/check.ts 的 config.rateLimit（Netlify 平台層）；
// 這裡是程式層的第二道，函式實例之間不共用記憶體，所以只是「盡量擋」。
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>()

  return function check(key: string, now = Date.now()): { ok: true } | { ok: false; retryAfter: number } {
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs)
    if (recent.length >= limit) {
      hits.set(key, recent)
      return { ok: false, retryAfter: Math.ceil((windowMs - (now - recent[0])) / 1000) }
    }
    recent.push(now)
    hits.set(key, recent)
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k)
    }
    return { ok: true }
  }
}
