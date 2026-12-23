<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCheckStore } from '../stores/check'
import { useCountUp } from '../lib/countUp'
import { scoreLevel, toMarkdown } from '../lib/report'
import CheckItem from './CheckItem.vue'
import ScoreBar from './ScoreBar.vue'
import BrowserDots from './BrowserDots.vue'

const store = useCheckStore()
const report = computed(() => store.report!)
const shownScore = useCountUp(report.value.score)
const level = computed(() => scoreLevel(report.value.score))
const top = computed(() => report.value.topFixes.map((id) => report.value.checks.find((c) => c.id === id)!))
const others = computed(() => report.value.checks.filter((c) => !report.value.topFixes.includes(c.id)))
const counts = computed(() => ({
  pass: report.value.checks.filter((c) => c.status === 'pass').length,
  warn: report.value.checks.filter((c) => c.status === 'warn').length,
  fail: report.value.checks.filter((c) => c.status === 'fail').length,
}))
const toneText = computed(() => ({ ok: 'text-pass', warn: 'text-warn', bad: 'text-fail' })[level.value.tone])
const checkedAt = computed(() => new Date(report.value.checkedAt).toLocaleString('zh-TW', { hour12: false, dateStyle: 'medium', timeStyle: 'short' }))
const copyState = ref<'idle' | 'done' | 'fail'>('idle')

function printReport() {
  window.print()
}

async function copyReport() {
  const md = toMarkdown(report.value)
  try {
    await navigator.clipboard.writeText(md)
    copyState.value = 'done'
  } catch {
    copyState.value = 'fail'
  }
  setTimeout(() => (copyState.value = 'idle'), 2000)
}
</script>

<template>
  <section class="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-10 lg:items-start">
    <div class="min-w-0 space-y-10 print:space-y-6">
      <!-- 報告抬頭：同一條網址列，變成報告的抬頭 -->
      <div class="print-break rounded-lg border border-line bg-surface">
        <div class="flex items-center gap-3 rounded-t-lg border-b border-line bg-subtle px-4 py-2.5">
          <BrowserDots />
          <span class="min-w-0 flex-1 truncate text-[13px] text-ink-soft">{{ report.finalUrl }}</span>
          <span v-if="report.demo" class="shrink-0 rounded-sm bg-warn-bg px-2 py-0.5 text-[12px] font-bold text-warn">示範資料</span>
        </div>
        <div class="p-5 sm:p-6">
          <p v-if="report.demo" class="mb-4 rounded-md border border-dashed border-warn/50 bg-warn-bg/50 px-3 py-2 text-[13px] text-warn">
            這是示範資料（虛構網站），不是真的連線檢查。
          </p>
          <div class="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p class="text-[13px] text-ink-soft outline-none" tabindex="-1" data-focus-target>AI 能見度分數</p>
              <div class="mt-1 flex items-baseline gap-2" role="img" :aria-label="`總分 ${report.score} 分，滿分 100`">
                <span class="num font-serif text-[72px] font-medium leading-none sm:text-[96px]">{{ shownScore }}</span>
                <span class="num text-[15px] text-ink-soft">／100</span>
              </div>
            </div>
            <div class="sm:max-w-[60%] sm:text-right">
              <h2 class="font-serif text-[24px] font-medium leading-snug" :class="toneText">{{ level.text }}</h2>
              <p class="num mt-1 text-[13px] text-ink-soft">檢查時間 {{ checkedAt }}</p>
            </div>
          </div>
          <div class="mt-5">
            <ScoreBar :checks="report.checks" />
            <p class="num flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
              <span class="text-pass">✓ 通過 {{ counts.pass }}</span>
              <span class="text-warn">! 建議改善 {{ counts.warn }}</span>
              <span class="text-fail">✕ 未通過 {{ counts.fail }}</span>
              <span class="text-ink-soft">色條長度＝該項配分，點或滑過看怎麼改</span>
            </p>
          </div>
          <p v-if="report.truncated" class="mt-3 text-[13px] text-ink-soft">網頁檔案很大，只讀了前 1.5 MB。</p>
        </div>
      </div>

      <!-- 先改這三項 -->
      <div v-if="top.length">
        <h2 class="font-serif text-[28px] font-medium leading-snug">先改這 {{ top.length }} 項最有感</h2>
        <p class="mt-1 mb-4 text-[14px] text-ink-soft">依扣分多寡排序。點開看為什麼重要、WordPress 怎麼改，或直接把程式碼交給工程師。</p>
        <div class="overflow-hidden rounded-lg border border-line bg-surface">
          <CheckItem v-for="(c, i) in top" :key="c.id" :check="c" :rank="i + 1" :default-open="i === 0" />
        </div>
      </div>
      <div v-else class="rounded-lg border border-pass/30 bg-pass-bg p-5 font-serif text-[18px] font-medium text-pass">全部通過，AI 讀你的網站應該沒什麼障礙。</div>

      <!-- 其他項目 -->
      <div>
        <h2 class="mb-2 font-serif text-[28px] font-medium leading-snug">{{ top.length ? '其他檢查項目' : '全部檢查項目' }}</h2>
        <div class="border-t border-line-strong">
          <CheckItem v-for="c in others" :key="c.id" :check="c" />
        </div>
      </div>
    </div>

    <!-- 摘要與匯出：桌機固定在右側，手機排到最後 -->
    <aside class="grid gap-4 sm:grid-cols-2 lg:sticky lg:top-6 lg:grid-cols-1 print:block">
      <div class="no-print rounded-lg border border-line bg-surface p-5">
        <h2 class="font-serif text-[20px] font-medium leading-snug">把報告交給工程師</h2>
        <p class="mt-1 text-[13px] leading-relaxed text-ink-soft">複製成文字貼到 LINE 或 Email，或存成 PDF 留著對照。</p>
        <div class="mt-4 grid gap-2">
          <button type="button" class="h-11 rounded-md bg-action px-4 font-semibold text-white transition-colors hover:bg-action-deep" @click="copyReport">
            {{ copyState === 'done' ? '已複製 ✓' : copyState === 'fail' ? '複製失敗，請改用列印' : '複製報告' }}
          </button>
          <button type="button" class="h-11 rounded-md bg-subtle px-4 font-semibold transition-colors hover:bg-line" @click="printReport">
            列印／存 PDF
          </button>
        </div>
      </div>
      <div class="p-5 text-[13px] leading-relaxed text-ink-soft">
        <h2 class="font-serif text-[18px] font-medium text-ink">分數怎麼算</h2>
        <p class="mt-1">11 項各有配分，合計 100。通過拿全分、建議改善拿一半、未通過 0 分。分數是規則判斷，不代表 AI 一定會推薦或不推薦你。</p>
      </div>
    </aside>
  </section>
</template>
