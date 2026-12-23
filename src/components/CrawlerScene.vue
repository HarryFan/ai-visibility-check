<script setup lang="ts">
// 首頁主動畫：「AI 爬蟲視角」。SVG 畫網頁與檢查結果，PixiJS 只疊上光點；
// 下方讀取紀錄只顯示真的發生的事（網址、逐項結果、總分），不編造過程。
// 沒載入 PixiJS（減少動態、載入失敗）時，SVG 與讀取紀錄仍然完整。
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { CHECK_ORDER } from '../../shared/analyze'
import { useCheckStore } from '../stores/check'
import { scoreLevel } from '../lib/report'
import { BLOCKS, SCENE } from '../lib/sceneLayout'
import type { CrawlerSceneHandle } from '../lib/crawlerScene'

/** 畫面放大倍數：座標沿用 SCENE，只放大顯示 */
const ZOOM = 1.32
const W = Math.round(SCENE.width * ZOOM)
const H = Math.round(SCENE.height * ZOOM)

const store = useCheckStore()
const host = useTemplateRef<HTMLElement>('host')
const ready = ref(false)
const paused = ref(false)
const onScreen = ref(true)

const SYMBOL = { pass: '✓', warn: '!', fail: '✕' }
const blocks = computed(() =>
  BLOCKS.map((b) => {
    const i = CHECK_ORDER.indexOf(b.id)
    return { ...b, status: i < store.revealed ? store.report?.checks[i]?.status : undefined }
  }),
)

/** 讀取紀錄：最多 4 行，最新在最下面 */
type Line = { key: string; tone: 'dim' | 'ink' | 'pass' | 'warn' | 'fail' | 'accent'; mark: string; text: string; tail?: string }
const lines = computed<Line[]>(() => {
  const host = (() => {
    try {
      return new URL(store.url).host
    } catch {
      return store.url
    }
  })()
  switch (store.phase) {
    case 'idle':
      return [
        { key: 'i1', tone: 'dim', mark: '·', text: '會讀：網頁 HTML、robots.txt、sitemap、llms.txt' },
        { key: 'i2', tone: 'dim', mark: '·', text: '不執行 JavaScript，跟多數 AI 爬蟲一樣' },
        { key: 'i3', tone: 'accent', mark: '›', text: '等你貼上網址', tail: 'caret' },
      ]
    case 'checking':
      return [
        { key: 'c1', tone: 'ink', mark: '›', text: `GET ${host || '…'}` },
        { key: 'c2', tone: 'dim', mark: '·', text: '讀取網頁與公開設定檔', tail: 'caret' },
      ]
    case 'error':
      return [
        { key: 'e1', tone: 'ink', mark: '›', text: `GET ${host || '…'}` },
        { key: 'e2', tone: 'fail', mark: '✕', text: store.error?.message ?? '檢查沒有完成' },
      ]
    default: {
      const report = store.report
      if (!report) return []
      const shown = report.checks.slice(0, store.revealed)
      const recent = shown.slice(-3).map<Line>((c) => ({
        key: c.id,
        tone: c.status,
        mark: SYMBOL[c.status],
        text: c.label,
      }))
      if (store.phase === 'done') {
        return [
          ...recent.slice(-2),
          { key: 'score', tone: 'accent', mark: '=', text: `${report.score}／100　${scoreLevel(report.score).text}` },
        ]
      }
      return recent
    }
  }
})

const statusText = computed(
  () =>
    ({ idle: '待命', checking: '讀取中', revealing: '判讀中', done: '完成', error: '中斷' })[store.phase],
)

let scene: CrawlerSceneHandle | undefined
let observer: IntersectionObserver | undefined
let unmounted = false

async function load() {
  try {
    const { createCrawlerScene } = await import('../lib/crawlerScene')
    if (unmounted || !host.value) return
    const created = await createCrawlerScene(host.value, ZOOM)
    if (unmounted) return created.destroy()
    scene = created
    scene.setPhase(store.phase)
    ready.value = true
  } catch (e) {
    // 動畫只是加分，失敗就留下靜態圖，不影響健檢
    console.warn('[scene] 動畫沒有載入', e)
  }
}

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  observer = new IntersectionObserver(([entry]) => (onScreen.value = entry.isIntersecting))
  observer.observe(host.value!)
  // 等瀏覽器有空才下載，不跟網址列搶資源
  if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 2000 })
  else setTimeout(load, 300)
})
onBeforeUnmount(() => {
  unmounted = true
  observer?.disconnect()
  scene?.destroy()
})

watch([ready, paused, onScreen], () => scene?.setRunning(!paused.value && onScreen.value))
watch(() => store.phase, (phase) => scene?.setPhase(phase))
watch(
  () => store.revealed,
  (n) => {
    const check = n > 0 && store.report?.checks[n - 1]
    if (check) scene?.reveal(check.id, check.status)
  },
)
</script>

<template>
  <figure class="scene-frame rounded-frame bg-ink p-2.5 pb-0" :style="{ width: `${W + 20}px` }">
    <figcaption class="flex items-center gap-2.5 px-2 pb-2.5 pt-1 text-[12px] text-white/70">
      <span class="scene-pulse size-2 rounded-full" :class="`is-${store.phase}`" aria-hidden="true" />
      <span class="font-bold text-white">AI 爬蟲視角</span>
      <span class="num">{{ statusText }}</span>
      <!-- 會持續播放的動畫要能讓使用者停下來 -->
      <button
        v-if="ready"
        type="button"
        class="ml-auto rounded-sm px-1.5 py-0.5 text-white/70 hover:text-white focus-visible:outline-white"
        :aria-pressed="paused"
        @click="paused = !paused"
      >
        {{ paused ? '播放動畫' : '暫停動畫' }}
      </button>
    </figcaption>

    <div class="relative overflow-hidden rounded-[16px]" aria-hidden="true">
      <svg class="block" :width="W" :height="H" :viewBox="`0 0 ${SCENE.width} ${SCENE.height}`">
        <rect x="0" y="0" :width="SCENE.width" :height="SCENE.height" class="fill-surface" />
        <path :d="`M0 32.5H${SCENE.width}`" class="stroke-line" />
        <circle cx="16" cy="16" r="3.5" fill="#f0625a" />
        <circle cx="28" cy="16" r="3.5" fill="#f5bd4f" />
        <circle cx="40" cy="16" r="3.5" fill="#5dc565" />
        <g v-for="b in blocks" :key="b.id" class="block-item" :class="b.status ?? 'unknown'">
          <rect :x="b.x" :y="b.y" :width="b.w" :height="b.h" rx="4" />
          <text v-if="b.text" :x="b.x + 8" :y="b.y + Math.min(b.h / 2, 16) + 3.5">{{ b.text }}</text>
          <text v-if="b.status" class="symbol" text-anchor="end" :x="b.x + b.w - 7" :y="b.y + Math.min(b.h / 2, 16) + 3.5">{{ SYMBOL[b.status] }}</text>
        </g>
      </svg>
      <div ref="host" class="scene-canvas absolute inset-0" />
      <!-- 檢查中：整頁由上往下掃過 -->
      <div v-if="store.phase === 'checking'" class="scene-sweep" />
    </div>

    <!-- 讀取紀錄：螢幕報讀以網址列下方的進度區為準，這裡不重複朗讀 -->
    <ol class="scene-log num h-[96px] px-2 py-3 text-[13px] leading-[1.65]" aria-hidden="true">
      <TransitionGroup name="log">
        <li v-for="l in lines" :key="l.key" class="flex gap-2.5 truncate" :class="`tone-${l.tone}`">
          <span class="w-3 shrink-0 text-center">{{ l.mark }}</span>
          <span class="truncate">{{ l.text }}</span>
          <span v-if="l.tail === 'caret'" class="scene-caret" />
        </li>
      </TransitionGroup>
    </ol>
  </figure>
</template>

<style scoped>
.scene-frame {
  box-shadow: 0 2px 4px rgba(11, 40, 51, 0.1), 0 32px 64px -32px rgba(11, 40, 51, 0.45);
}
.block-item rect { fill: var(--color-subtle); stroke: transparent; transition: fill 0.35s, stroke 0.35s; }
.block-item text { fill: var(--color-ink-soft); font-size: 10px; transition: fill 0.35s; }
.block-item .symbol { font-size: 11px; font-weight: 800; }
.pass rect { fill: var(--color-pass-bg); stroke: var(--color-pass); }
.pass text { fill: var(--color-pass); }
.warn rect { fill: var(--color-warn-bg); stroke: var(--color-warn-mark); }
.warn text { fill: var(--color-warn); }
.fail rect { fill: var(--color-fail-bg); stroke: var(--color-fail); stroke-dasharray: 3 3; }
.fail text { fill: var(--color-fail); }
.scene-canvas { pointer-events: none; }

/* 深色底上的狀態色：提高亮度，對比 ≥ 4.5:1 */
.tone-dim { color: rgb(255 255 255 / 0.58); }
.tone-ink { color: #fff; }
.tone-accent { color: #7fd6e0; font-weight: 700; }
.tone-pass { color: #6fd6a4; }
.tone-warn { color: #f4c76a; }
.tone-fail { color: #ff8f85; }

.scene-pulse { background: rgb(255 255 255 / 0.4); }
.scene-pulse.is-checking, .scene-pulse.is-revealing { background: #7fd6e0; animation: pulse 1s ease-in-out infinite; }
.scene-pulse.is-done { background: #6fd6a4; }
.scene-pulse.is-error { background: #ff8f85; }
@keyframes pulse { 50% { opacity: 0.35; } }

.scene-caret { width: 7px; height: 1.1em; align-self: center; background: currentColor; animation: caret 1.1s steps(1) infinite; }
@keyframes caret { 50% { opacity: 0; } }

.scene-sweep {
  position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(to bottom, transparent 0%, rgb(50 184 198 / 0.10) 70%, rgb(50 184 198 / 0.55) 100%);
  height: 38%;
  animation: sweep 1.6s cubic-bezier(.45,0,.2,1) infinite;
}
@keyframes sweep { from { transform: translateY(-100%); } to { transform: translateY(270%); } }

.log-enter-active { transition: opacity .35s cubic-bezier(.2,.7,.2,1), transform .35s cubic-bezier(.2,.7,.2,1), filter .35s; }
.log-enter-from { opacity: 0; transform: translateY(6px); filter: blur(3px); }
.log-leave-active { display: none; }
.log-move { transition: transform .3s cubic-bezier(.2,.7,.2,1); }

@media (prefers-reduced-motion: reduce) {
  .scene-pulse, .scene-caret, .scene-sweep { animation: none; }
  .scene-sweep { display: none; }
  .log-enter-active, .log-move { transition: none; }
}
</style>
