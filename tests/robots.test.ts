import { describe, expect, it } from 'vitest'
import { isBlocked, parseRobots } from '../shared/robots'

describe('robots.txt', () => {
  const txt = `User-agent: GPTBot
Disallow: /

User-agent: *
Disallow: /admin
Sitemap: https://a.example/sitemap.xml`
  it('指定的爬蟲被擋', () => expect(isBlocked(txt, 'GPTBot')).toBe(true))
  it('沒指定的爬蟲走 * 規則', () => expect(isBlocked(txt, 'PerplexityBot')).toBe(false))
  it('讀得到 Sitemap', () => expect(parseRobots(txt).sitemaps).toEqual(['https://a.example/sitemap.xml']))
  it('全站擋住', () => expect(isBlocked('User-agent: *\nDisallow: /', 'OAI-SearchBot')).toBe(true))
  it('多個 user-agent 共用一組規則', () =>
    expect(isBlocked('User-agent: ClaudeBot\nUser-agent: PerplexityBot\nDisallow: /', 'PerplexityBot')).toBe(true))
})

describe('robots.txt：萬用字元', () => {
  it('Disallow: /* 也算整站擋住', () => expect(isBlocked('User-agent: *\nDisallow: /*', 'OAI-SearchBot')).toBe(true))
})
