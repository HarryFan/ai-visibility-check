import { ADVICE } from '../../shared/advice'
import type { CheckStatus, Report } from '../../shared/types'

export const STATUS_TEXT: Record<CheckStatus, string> = { pass: '通過', warn: '建議改善', fail: '未通過' }

export function scoreLevel(score: number) {
  if (score >= 80) return { text: 'AI 大致看得懂你', tone: 'ok' as const }
  if (score >= 50) return { text: 'AI 看得到，但有些地方讀不懂', tone: 'warn' as const }
  return { text: 'AI 很可能看不懂你的網站', tone: 'bad' as const }
}

/** 外部網站的內容可能含換行，要併成一行，才不會在報告裡插入標題或弄斷表格 */
const oneLine = (s: string) => s.replace(/\s*[\r\n]\s*/g, ' ')

/** 匯出成 Markdown，方便貼給接案工程師（LINE、Email 都能貼） */
export function toMarkdown(r: Report): string {
  const lines: string[] = []
  lines.push(`# AI 搜尋能見度健檢報告${r.demo ? '（示範資料）' : ''}`)
  lines.push('')
  lines.push(`- 網址：${r.finalUrl}`)
  lines.push(`- 檢查時間：${new Date(r.checkedAt).toLocaleString('zh-TW', { hour12: false })}`)
  lines.push(`- 總分：${r.score} / 100（${scoreLevel(r.score).text}）`)
  lines.push('')
  lines.push('## 先改這三項')
  r.topFixes.forEach((id, i) => {
    const c = r.checks.find((x) => x.id === id)!
    lines.push('')
    lines.push(`### ${i + 1}. ${c.label}（${STATUS_TEXT[c.status]}）`)
    lines.push(`- 看到的狀況：${oneLine(c.found)}`)
    lines.push(`- 為什麼重要：${ADVICE[id].why}`)
    lines.push('- 給工程師：')
    lines.push('```')
    lines.push(ADVICE[id].engineer)
    lines.push('```')
  })
  lines.push('')
  lines.push('## 全部項目')
  lines.push('')
  lines.push('| 項目 | 結果 | 看到的狀況 |')
  lines.push('| --- | --- | --- |')
  for (const c of r.checks) {
    lines.push(`| ${c.label} | ${STATUS_TEXT[c.status]} | ${oneLine(c.found).replace(/\|/g, '｜')} |`)
  }
  return lines.join('\n')
}
