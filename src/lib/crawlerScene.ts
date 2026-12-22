// 首頁光點動畫（只在電腦版動態載入）。只畫光點，網頁與檢查結果由 CrawlerScene.vue 的 SVG 負責。
// CSP 不允許 eval：這個模組讓 PixiJS 改用靜態程式碼，必須最先載入。
import 'pixi.js/unsafe-eval'
import { Application, Container, Graphics, Sprite, type Texture } from 'pixi.js'
import type { CheckId, CheckStatus } from '../../shared/types'
import type { Phase } from '../stores/check'
import { BLOCKS, SCENE, type Block } from './sceneLayout'

const COBALT = 0x2f4bdb
const STATUS_COLOR: Record<CheckStatus, number> = { pass: 0x1e7a52, warn: 0xd9a23a, fail: 0xb4302a }
const TRAIL = 16
const SPEED: Record<Phase, number> = { idle: 1.1, checking: 3.4, revealing: 3.8, done: 0.8, error: 0 }

interface Crawler {
  x: number
  y: number
  vx: number
  vy: number
  target: Block
  /** 停在區塊上「閱讀」的剩餘時間（ms） */
  rest: number
  dots: Sprite[]
}
interface Spark { sprite: Sprite; vx: number; vy: number; life: number }
interface Glow { shape: Graphics; life: number }

export interface CrawlerSceneHandle {
  setPhase(phase: Phase): void
  reveal(id: CheckId, status: CheckStatus): void
  setRunning(running: boolean): void
  destroy(): void
}

/** zoom：畫面放大倍數；座標仍用 SCENE 的原始尺寸 */
export async function createCrawlerScene(host: HTMLElement, zoom = 1): Promise<CrawlerSceneHandle> {
  const app = new Application()
  await app.init({
    width: SCENE.width * zoom,
    height: SCENE.height * zoom,
    backgroundAlpha: 0,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    preference: 'webgl',
    autoStart: false,
  })
  app.ticker.maxFPS = 60
  host.append(app.canvas)

  const glowLayer = new Container()
  const dotLayer = new Container()
  app.stage.scale.set(zoom)
  app.stage.addChild(glowLayer, dotLayer)
  const texture = softDot(app)

  let phase: Phase = 'idle'
  let readable = BLOCKS
  const pointer = { x: 0, y: 0, active: false }
  const sparks: Spark[] = []
  const glows: Glow[] = []
  const crawlers: Crawler[] = [0, 1, 2].map((i) => {
    const target = BLOCKS[i * 4]
    const dots = Array.from({ length: TRAIL }, (_, n) => {
      const s = new Sprite(texture)
      s.anchor.set(0.5)
      s.tint = COBALT
      s.scale.set(0.42 * (1 - n / TRAIL) + 0.06)
      s.alpha = 0.95 * (1 - n / TRAIL) ** 1.6
      dotLayer.addChild(s)
      return s
    })
    const c = { ...center(target), vx: 0, vy: 0, target, rest: 0, dots }
    dots.forEach((d) => d.position.set(c.x, c.y))
    return c
  })

  function pickTarget(c: Crawler) {
    const free = readable.filter((b) => b !== c.target && !crawlers.some((o) => o.target === b))
    c.target = free[Math.floor(Math.random() * free.length)] ?? c.target
  }

  function glow(block: Block, color: number, strength = 1) {
    const shape = new Graphics().roundRect(block.x, block.y, block.w, block.h, 4).fill({ color, alpha: 0.3 * strength })
    glowLayer.addChild(shape)
    glows.push({ shape, life: 1 })
  }

  function burst(block: Block, color: number, count: number) {
    const { x, y } = center(block)
    for (let i = 0; i < count; i++) {
      const sprite = new Sprite(texture)
      const angle = Math.random() * Math.PI * 2
      const speed = 0.4 + Math.random() * 1.3
      sprite.anchor.set(0.5)
      sprite.tint = color
      sprite.scale.set(0.1 + Math.random() * 0.12)
      sprite.position.set(x + (Math.random() - 0.5) * block.w * 0.6, y)
      dotLayer.addChild(sprite)
      sparks.push({ sprite, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1 })
    }
  }

  function moveCrawler(c: Crawler, i: number, dt: number, ms: number) {
    const speed = SPEED[phase]
    if (phase === 'error') {
      // 失敗：光點往外散開、淡出
      c.x += c.vx * dt
      c.y += c.vy * dt
      c.dots.forEach((d) => (d.alpha *= 0.96 ** dt))
    } else {
      // 游標靠近時，第一顆光點會跟過去
      const chase = pointer.active && i === 0 && (phase === 'idle' || phase === 'done')
      const goal = chase ? pointer : center(c.target)
      const dx = goal.x - c.x
      const dy = goal.y - c.y
      const dist = Math.hypot(dx, dy) || 1
      if (!chase && dist < 7) {
        if (c.rest <= 0) {
          c.rest = phase === 'checking' ? 90 : 520
          glow(c.target, COBALT, phase === 'checking' ? 0.9 : 0.6)
          if (phase === 'checking') burst(c.target, COBALT, 4)
        }
        c.rest -= ms
        if (c.rest <= 0) pickTarget(c)
      }
      const pull = Math.min(dist / 30, 1) * speed
      // 加一點側向力，路徑才會是弧線
      const swirl = Math.min(dist / 90, 1) * 0.5 * speed * (i % 2 ? 1 : -1)
      const ease = 1 - 0.9 ** dt
      c.vx += ((dx / dist) * pull - (dy / dist) * swirl - c.vx) * ease
      c.vy += ((dy / dist) * pull + (dx / dist) * swirl - c.vy) * ease
      c.x += c.vx * dt
      c.y += c.vy * dt
    }
    let px = c.x
    let py = c.y
    for (const [n, d] of c.dots.entries()) {
      const k = n === 0 ? 1 : 1 - 0.55 ** dt
      d.x += (px - d.x) * k
      d.y += (py - d.y) * k
      px = d.x
      py = d.y
    }
  }

  app.ticker.add((ticker) => {
    // 切回分頁時時間差會很大，限制住才不會瞬移
    const dt = Math.min(ticker.deltaTime, 3)
    crawlers.forEach((c, i) => moveCrawler(c, i, dt, ticker.deltaMS))
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]
      s.life -= 0.028 * dt
      s.sprite.x += s.vx * dt
      s.sprite.y += s.vy * dt
      s.sprite.alpha = Math.max(s.life, 0)
      if (s.life <= 0) {
        s.sprite.destroy()
        sparks.splice(i, 1)
      }
    }
    for (let i = glows.length - 1; i >= 0; i--) {
      const g = glows[i]
      g.life -= 0.022 * dt
      g.shape.alpha = Math.max(g.life, 0)
      if (g.life <= 0) {
        g.shape.destroy()
        glows.splice(i, 1)
      }
    }
  })

  const onMove = (e: PointerEvent) => {
    const r = host.getBoundingClientRect()
    pointer.x = ((e.clientX - r.left) / r.width) * SCENE.width
    pointer.y = ((e.clientY - r.top) / r.height) * SCENE.height
    pointer.active = true
  }
  host.parentElement?.addEventListener('pointermove', onMove, { passive: true })
  const onLeave = () => (pointer.active = false)
  host.parentElement?.addEventListener('pointerleave', onLeave)

  return {
    setPhase(next) {
      if (next === phase) return
      const wasError = phase === 'error'
      phase = next
      if (next === 'checking' || next === 'idle') readable = BLOCKS
      if (next === 'error') {
        for (const c of crawlers) {
          const angle = Math.atan2(c.y - SCENE.height / 2, c.x - SCENE.width / 2)
          c.vx = Math.cos(angle) * 2.2
          c.vy = Math.sin(angle) * 2.2
        }
        return
      }
      for (const c of crawlers) {
        c.rest = 0
        if (wasError) {
          c.dots.forEach((d, n) => (d.alpha = 0.95 * (1 - n / TRAIL) ** 1.6))
        }
        pickTarget(c)
      }
    },
    reveal(id, status) {
      const block = BLOCKS.find((b) => b.id === id)
      if (!block) return
      glow(block, STATUS_COLOR[status], 1.4)
      burst(block, STATUS_COLOR[status], 9)
      // 沒通過的區塊，光點之後不再過去：AI 讀不到
      if (status === 'fail') readable = readable.filter((b) => b !== block)
      const nearest = [...crawlers].sort((a, b) => distance(a, block) - distance(b, block))[0]
      nearest.target = block
      nearest.rest = 0
    },
    setRunning(running) {
      if (running) app.start()
      else app.stop()
    },
    destroy() {
      host.parentElement?.removeEventListener('pointermove', onMove)
      host.parentElement?.removeEventListener('pointerleave', onLeave)
      app.destroy({ removeView: true }, { children: true })
      texture.destroy(true)
    },
  }
}

function center(b: Block) {
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 }
}

function distance(c: Crawler, b: Block) {
  const p = center(b)
  return Math.hypot(c.x - p.x, c.y - p.y)
}

/** 中心實、邊緣柔的圓點；一張貼圖給所有光點共用 */
function softDot(app: Application): Texture {
  const g = new Graphics()
  for (let r = 16; r > 5; r--) g.circle(0, 0, r).fill({ color: 0xffffff, alpha: 0.045 })
  g.circle(0, 0, 5).fill(0xffffff)
  const texture = app.renderer.generateTexture({ target: g, resolution: 2, antialias: true })
  g.destroy()
  return texture
}
