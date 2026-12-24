// 簡化版 robots.txt 解析：只判斷某個爬蟲能不能讀首頁（/）。
// 規則：先找名字相符的群組，找不到才用 *；Disallow: / 且沒有 Allow: / 就算擋住。

export interface AiBot {
  name: string
  owner: string
  /** search = 影響 AI 搜尋結果；training = 只影響模型訓練 */
  kind: 'search' | 'training'
}

export const AI_BOTS: AiBot[] = [
  // Google、Bing 的 AI 回答取自一般搜尋的索引，擋了搜尋爬蟲就讀不到內容
  { name: 'Googlebot', owner: 'Google 搜尋與 AI 摘要', kind: 'search' },
  { name: 'Bingbot', owner: 'Bing 搜尋與 Copilot', kind: 'search' },
  { name: 'OAI-SearchBot', owner: 'ChatGPT 搜尋', kind: 'search' },
  { name: 'PerplexityBot', owner: 'Perplexity', kind: 'search' },
  { name: 'Claude-SearchBot', owner: 'Claude 搜尋', kind: 'search' },
  { name: 'GPTBot', owner: 'OpenAI 訓練', kind: 'training' },
  { name: 'ClaudeBot', owner: 'Anthropic 訓練', kind: 'training' },
  { name: 'Google-Extended', owner: 'Gemini 訓練', kind: 'training' },
]

interface Group {
  agents: string[]
  allowRoot: boolean
  disallowRoot: boolean
}

export function parseRobots(text: string): { groups: Group[]; sitemaps: string[] } {
  const groups: Group[] = []
  const sitemaps: string[] = []
  let current: Group | null = null
  let lastWasAgent = false

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*/, '').trim()
    if (!line) continue
    const idx = line.indexOf(':')
    if (idx === -1) continue
    const key = line.slice(0, idx).trim().toLowerCase()
    const value = line.slice(idx + 1).trim()

    if (key === 'sitemap') {
      if (value) sitemaps.push(value)
      continue
    }
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], allowRoot: false, disallowRoot: false }
        groups.push(current)
      }
      current.agents.push(value.toLowerCase())
      lastWasAgent = true
      continue
    }
    lastWasAgent = false
    if (!current) continue
    if (key === 'disallow' && (value === '/' || value === '/*')) current.disallowRoot = true
    if (key === 'allow' && value === '/') current.allowRoot = true
  }
  return { groups, sitemaps }
}

export function isBlocked(text: string, botName: string): boolean {
  const { groups } = parseRobots(text)
  const name = botName.toLowerCase()
  const specific = groups.filter((g) => g.agents.includes(name))
  const target = specific.length ? specific : groups.filter((g) => g.agents.includes('*'))
  return target.some((g) => g.disallowRoot && !g.allowRoot)
}
