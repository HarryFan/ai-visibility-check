import { describe, expect, it } from 'vitest'
import { createRateLimiter } from '../server/rateLimit'

describe('限流', () => {
  it('同一個 IP 第 6 次被擋，一分鐘後恢復', () => {
    const check = createRateLimiter(5, 60_000)
    for (let i = 0; i < 5; i++) expect(check('1.2.3.4', 1000 + i).ok).toBe(true)
    const sixth = check('1.2.3.4', 2000)
    expect(sixth.ok).toBe(false)
    if (!sixth.ok) expect(sixth.retryAfter).toBeGreaterThan(0)
    expect(check('5.6.7.8', 2000).ok).toBe(true)
    expect(check('1.2.3.4', 62_000).ok).toBe(true)
  })
})
