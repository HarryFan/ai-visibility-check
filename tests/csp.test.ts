// 檢查 netlify.toml 的安全標頭有沒有被放寬。只驗設定內容；瀏覽器與部署後的實際效果要另外確認。
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const headers = read('netlify.toml').split('[[headers]]').slice(1)
const csp = headers[0]?.match(/^\s*Content-Security-Policy = "([^"]+)"/m)?.[1] ?? ''
const directives = Object.fromEntries(
  csp.split(';').map((d) => {
    const [name, ...values] = d.trim().split(/\s+/)
    return [name, values.join(' ')]
  }),
)

describe('CSP 設定', () => {
  it('套用到全站，而且只有一組標頭設定', () => {
    expect(headers).toHaveLength(1)
    expect(headers[0]).toMatch(/^\s*for = "\/\*"/m)
  })

  it('只允許自己的資源；只有樣式能 inline、圖片能用 data:', () => {
    expect(directives).toEqual({
      'default-src': "'self'",
      'script-src': "'self'",
      'style-src': "'self' 'unsafe-inline'",
      'img-src': "'self' data:",
      'connect-src': "'self'",
      'frame-ancestors': "'none'",
      'base-uri': "'self'",
      'form-action': "'self'",
    })
  })

  it('index.html 沒有會被 CSP 擋掉的 inline script', () => {
    const scripts = read('index.html').match(/<script\b[^>]*>/g) ?? []
    expect(scripts.length).toBeGreaterThan(0)
    for (const tag of scripts) expect(tag).toMatch(/\ssrc="\//)
  })
})
