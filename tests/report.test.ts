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

  it.each([
    ['\\n', '\n\n'],
    ['\\r\\n', '\r\n\r\n'],
    ['\\r', '\r\r'],
  ])('外部內容用 %s 換行，不能在報告裡插入標題', (_name, br) => {
    const r = analyze({
      inputUrl: 'https://a.example/',
      finalUrl: 'https://a.example/',
      html: `<html><head><meta name="description" content="短${br}## 假標題"></head><body></body></html>`,
      robots: null,
      llms: null,
      sitemapUrl: null,
    })
    // 只留描述這一項在「先改這三項」，確認真的測到那一段
    const md = toMarkdown({ ...r, topFixes: ['description'] })
    expect(r.checks.find((c) => c.id === 'description')!.found).toContain(br)
    expect(md).toContain('- 看到的狀況：')
    expect(md.split(/\r\n|\r|\n/).filter((l) => l.trim().startsWith('## '))).toEqual(['## 先改這三項', '## 全部項目'])
  })
})
