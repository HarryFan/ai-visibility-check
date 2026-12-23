<script setup lang="ts">
import { defineAsyncComponent, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { CHECK_LABELS, CHECK_ORDER } from '../shared/analyze'
import { useCheckStore } from './stores/check'
import UrlForm from './components/UrlForm.vue'
import DemoPicker from './components/DemoPicker.vue'
import ProgressPanel from './components/ProgressPanel.vue'
import ErrorPanel from './components/ErrorPanel.vue'
import ReportView from './components/ReportView.vue'

const store = useCheckStore()
// 主動畫只給電腦版：手機與平板不渲染，也不會下載動畫程式
const CrawlerScene = defineAsyncComponent(() => import('./components/CrawlerScene.vue'))
const desktop = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)')
const showScene = ref(desktop.matches)
const onDesktopChange = (e: MediaQueryListEvent) => (showScene.value = e.matches)
desktop.addEventListener('change', onDesktopChange)
onBeforeUnmount(() => desktop.removeEventListener('change', onDesktopChange))

const groups = [
  { title: 'AI 進不進得來', ids: ['robots', 'noJsText', 'sitemap', 'llmsTxt'] },
  { title: 'AI 讀不讀得懂', ids: ['title', 'description', 'headings', 'lang'] },
  { title: 'AI 認不認得出你', ids: ['jsonLd', 'canonical', 'openGraph'] },
] as const

// 小螢幕上結果區在第一屏之外，按下檢查會像沒反應：看不到時才捲過去
const stage = ref<HTMLElement>()
watch(
  () => store.phase,
  async (phase) => {
    // 結果或錯誤出來時，鍵盤與螢幕報讀的焦點移到那一區（送出鈕停用後焦點會掉回頁首）
    if (phase === 'done' || phase === 'error') {
      await nextTick()
      stage.value?.querySelector<HTMLElement>('[data-focus-target]')?.focus({ preventScroll: true })
      return
    }
    if (phase !== 'checking') return
    await nextTick()
    const top = stage.value?.getBoundingClientRect().top ?? 0
    // 電腦版的主動畫就在上方演出檢查過程，盡量不要把它捲走
    const limit = showScene.value ? 0.8 : 0.6
    if (top >= 0 && top <= window.innerHeight * limit) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stage.value?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  },
)
</script>

<template>
  <div class="min-h-dvh">
    <header class="no-print border-b border-line">
      <div class="mx-auto flex h-14 max-w-6xl items-center gap-3 px-page short:h-11">
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          <rect x="1" y="3" width="20" height="16" rx="3" fill="none" stroke="#0b2833" stroke-width="1.8" />
          <path d="M1 8h20" stroke="#0b2833" stroke-width="1.8" />
          <circle cx="11" cy="13.5" r="2.6" fill="#016a71" />
        </svg>
        <span class="text-[15px] font-bold">AI 看得到你嗎？</span>
        <span class="hidden text-[13px] text-ink-soft sm:inline">網站 AI 搜尋能見度健檢</span>
      </div>
    </header>

    <main class="mx-auto max-w-6xl px-page pb-16">
      <section
        class="no-print pb-8 pt-10 sm:pt-16 short:pb-6 short:pt-5"
        :class="showScene ? 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-12 pb-14 pt-20' : 'max-w-[720px]'"
      >
        <div>
          <h1
            class="font-serif font-medium leading-[1.12]"
            :class="showScene ? 'text-[clamp(46px,4.9vw,66px)]' : 'text-[36px] sm:text-[48px]'"
          >AI 看得到你嗎？</h1>
          <p class="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-ink-soft" :class="showScene && 'text-[17px]'">
            貼上網址，一分鐘看懂 ChatGPT、Gemini、Perplexity 這類 AI 搜尋讀不讀得懂你的網站，以及先改哪三件事。
          </p>
          <div class="mt-7 short:mt-4"><UrlForm /></div>
          <div class="mt-1"><DemoPicker /></div>
        </div>
        <CrawlerScene v-if="showScene" />
      </section>

      <div ref="stage" class="scroll-mt-4 space-y-6">
        <ProgressPanel v-if="store.phase === 'checking' || store.phase === 'revealing'" :key="store.url" class="max-w-[880px]" />
        <ErrorPanel v-else-if="store.phase === 'error'" class="max-w-[880px]" />
        <ReportView v-else-if="store.phase === 'done' && store.report" />

        <!-- 還沒檢查時：說明會檢查什麼 -->
        <section v-else class="no-print rounded-frame bg-subtle px-5 py-7 sm:px-8 sm:py-9">
          <h2 class="font-serif text-[26px] font-medium leading-snug">會檢查這 {{ CHECK_ORDER.length }} 項</h2>
          <p class="mt-1 text-[14px] text-ink-soft">只讀你輸入的那一頁與公開的設定檔，不需要登入，也不用裝任何東西。</p>
          <div class="mt-7 grid gap-8 sm:grid-cols-3">
            <div v-for="g in groups" :key="g.title">
              <h3 class="border-b border-line-strong pb-2.5 font-serif text-[18px] font-medium">{{ g.title }}</h3>
              <ul class="mt-3 space-y-2 text-[14px] text-ink-soft">
                <li v-for="id in g.ids" :key="id">{{ CHECK_LABELS[id] }}</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </main>

    <footer class="no-print border-t border-line">
      <div class="mx-auto max-w-6xl px-page pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[13px] leading-relaxed text-ink-soft">
        <p>只檢查你輸入的那一頁與 robots.txt、llms.txt、sitemap 等公開檔案；不存網址、不存結果、不需要登入。</p>
        <p class="mt-1">檢查結果是規則判斷，不代表 AI 一定會推薦或不推薦你。© 2026 范綱栓，保留所有權利。</p>
      </div>
    </footer>
  </div>
</template>
