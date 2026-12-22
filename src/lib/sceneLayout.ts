import type { CheckId } from '../../shared/types'

/** 首頁示意網頁的尺寸與 11 個區塊的位置，SVG 與 PixiJS 共用同一份座標 */
export const SCENE = { width: 340, height: 296 }

export interface Block {
  id: CheckId
  x: number
  y: number
  w: number
  h: number
  /** 區塊上的小字，太小的區塊不放 */
  text?: string
}

export const BLOCKS: Block[] = [
  { id: 'canonical', x: 56, y: 9, w: 216, h: 14 },
  { id: 'lang', x: 282, y: 9, w: 44, h: 14, text: 'lang' },
  { id: 'title', x: 18, y: 46, w: 200, h: 20, text: '標題' },
  { id: 'description', x: 18, y: 73, w: 304, h: 16, text: '描述' },
  { id: 'openGraph', x: 18, y: 100, w: 136, h: 82, text: '分享預覽' },
  { id: 'headings', x: 164, y: 100, w: 158, h: 18, text: 'H1／H2' },
  { id: 'noJsText', x: 164, y: 125, w: 158, h: 57, text: '內文' },
  { id: 'jsonLd', x: 18, y: 193, w: 304, h: 32, text: 'JSON-LD' },
  { id: 'robots', x: 18, y: 242, w: 94, h: 36, text: 'robots.txt' },
  { id: 'sitemap', x: 123, y: 242, w: 94, h: 36, text: 'sitemap' },
  { id: 'llmsTxt', x: 228, y: 242, w: 94, h: 36, text: 'llms.txt' },
]
