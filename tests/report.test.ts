import { describe, expect, it } from 'vitest'
import { analyze } from '../shared/analyze'
import { toMarkdown } from '../src/lib/report'

describe('匯出 Markdown', () => {
  it('看到的狀況含換行時，表格列不會斷掉', () => {
    const r = analyze({
      inputUrl: 'https://a.example/',
      finalUrl: 'https://a.example/',
      html: '<html lang="zh-Hant-TW"><head><meta name="description" content="第一行說明文字第一行說明文字\n第二行說明文字第二行說明文字第二行"></head><body></body></html>',
      robots: null,
      llms: null,
      sitemapUrl: null,
    })
    const row = toMarkdown(r).split('\n').find((l) => l.startsWith('| 網頁描述'))!
    expect(row).toMatch(/\|$/)
  })
})
