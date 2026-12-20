<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCheckStore } from '../stores/check'
import { scoreLevel, toMarkdown } from '../lib/report'
import CheckItem from './CheckItem.vue'

const store = useCheckStore()
const report = computed(() => store.report!)
const level = computed(() => scoreLevel(report.value.score))
const top = computed(() => report.value.topFixes.map((id) => report.value.checks.find((c) => c.id === id)!))
const others = computed(() => report.value.checks.filter((c) => !report.value.topFixes.includes(c.id)))
const counts = computed(() => ({
  pass: report.value.checks.filter((c) => c.status === 'pass').length,
  warn: report.value.checks.filter((c) => c.status === 'warn').length,
  fail: report.value.checks.filter((c) => c.status === 'fail').length,
}))
const ringColor = computed(() => ({ ok: '#2f7d5b', warn: '#c8921a', bad: '#b23a3a' })[level.value.tone])
const dash = computed(() => `${(report.value.score / 100) * 301.6} 301.6`)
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
  <section class="space-y-6">
    <div
      v-if="report.demo"
      class="rounded-xl border border-dashed border-sun-deep bg-warn-bg px-4 py-2 text-sm font-medium text-warn"
    >
      這是示範資料（虛構網站），不是真的連線檢查。
    </div>

    <!-- 總分 -->
    <div class="print-break flex flex-col items-center gap-5 rounded-2xl border border-line bg-card p-6 sm:flex-row sm:p-8">
      <svg viewBox="0 0 110 110" class="size-32 shrink-0" role="img" :aria-label="`總分 ${report.score} 分`">
        <circle cx="55" cy="55" r="48" fill="none" stroke="#efe9df" stroke-width="10" />
        <circle
          cx="55" cy="55" r="48" fill="none" :stroke="ringColor" stroke-width="10" stroke-linecap="round"
          :stroke-dasharray="dash" transform="rotate(-90 55 55)" class="transition-all duration-700"
        />
        <text x="55" y="60" text-anchor="middle" font-size="30" font-weight="800" fill="#1f2a44">{{ report.score }}</text>
        <text x="55" y="78" text-anchor="middle" font-size="10" fill="#4a5572">/ 100</text>
      </svg>
      <div class="min-w-0 flex-1 text-center sm:text-left">
        <h2 class="text-2xl font-black">{{ level.text }}</h2>
        <p class="mt-1 break-all text-sm text-ink-soft">{{ report.finalUrl }}</p>
        <p class="mt-3 flex flex-wrap justify-center gap-3 text-sm sm:justify-start">
          <span class="text-ok">✓ 通過 {{ counts.pass }}</span>
          <span class="text-warn">! 建議改善 {{ counts.warn }}</span>
          <span class="text-bad">✕ 未通過 {{ counts.fail }}</span>
        </p>
        <p v-if="report.truncated" class="mt-2 text-xs text-ink-soft">首頁檔案很大，只讀了前 1.5 MB。</p>
      </div>
    </div>

    <!-- 先改這三項 -->
    <div v-if="top.length">
      <h2 class="mb-1 text-xl font-black">先改這 {{ top.length }} 項最有感</h2>
      <p class="mb-3 text-sm text-ink-soft">依照影響大小排序，點開看為什麼和怎麼改。</p>
      <div class="space-y-3">
        <CheckItem v-for="(c, i) in top" :key="c.id" :check="c" :rank="i + 1" :default-open="i === 0" />
      </div>
    </div>
    <div v-else class="rounded-2xl bg-ok-bg p-5 font-bold text-ok">全部通過，AI 讀你的網站應該沒什麼障礙。</div>

    <!-- 其他項目 -->
    <div>
      <h2 class="mb-3 text-xl font-black">其他檢查項目</h2>
      <div class="space-y-3">
        <CheckItem v-for="c in others" :key="c.id" :check="c" />
      </div>
    </div>

    <!-- 匯出 -->
    <div class="no-print flex flex-col gap-3 rounded-2xl bg-ink p-5 text-paper sm:flex-row sm:items-center">
      <p class="flex-1 text-sm">把報告轉給你的接案工程師，或存成 PDF 留著對照。</p>
      <div class="flex gap-2">
        <button type="button" class="rounded-xl bg-sun px-4 py-2 font-bold text-ink" @click="copyReport">
          {{ copyState === 'done' ? '已複製 ✓' : copyState === 'fail' ? '複製失敗，請改用列印' : '複製報告' }}
        </button>
        <button type="button" class="rounded-xl border border-paper/40 px-4 py-2 font-bold" @click="printReport">
          列印／存 PDF
        </button>
      </div>
    </div>
  </section>
</template>
