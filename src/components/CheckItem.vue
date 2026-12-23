<script setup lang="ts">
import { ref } from 'vue'
import { ADVICE } from '../../shared/advice'
import type { CheckResult } from '../../shared/types'
import StatusBadge from './StatusBadge.vue'
import ImpactMeter from './ImpactMeter.vue'

const props = defineProps<{ check: CheckResult; rank?: number; defaultOpen?: boolean }>()
const open = ref(!!props.defaultOpen)
const tab = ref<'wordpress' | 'engineer'>('wordpress')
const copied = ref(false)
const advice = ADVICE[props.check.id]
const panelId = `panel-${props.check.id}-${props.rank ?? 'all'}`
const TABS = ['wordpress', 'engineer'] as const

/** 頁籤：左右方向鍵切換，焦點跟著移動（WAI-ARIA Tabs 模式） */
function onTabKey(e: KeyboardEvent) {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  e.preventDefault()
  tab.value = TABS[(TABS.indexOf(tab.value) + 1) % TABS.length]
  document.getElementById(`${panelId}-tab-${tab.value}`)?.focus()
}

async function copyCode() {
  try {
    await navigator.clipboard.writeText(advice.engineer)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <article class="print-break border-b border-line last:border-b-0">
    <button
      type="button"
      class="group flex w-full items-start gap-3 py-4 text-left"
      :class="rank ? 'px-4 transition-colors hover:bg-canvas sm:px-5' : ''"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="open = !open"
    >
      <span
        v-if="rank"
        class="num w-6 shrink-0 text-center font-serif text-[24px] font-medium leading-6 text-accent"
        aria-hidden="true"
        >{{ rank }}</span
      >
      <span class="min-w-0 flex-1">
        <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="w-full text-[16px] font-semibold sm:w-auto">{{ check.label }}</span>
          <StatusBadge :status="check.status" />
          <ImpactMeter class="sm:hidden" :impact="check.impact" />
        </span>
        <!-- 檢查結果來自外部網站，一律用文字插值顯示，不用 v-html -->
        <span class="mt-1 block wrap-anywhere text-[14px] text-ink-soft">{{ check.found }}</span>
      </span>
      <span class="hidden shrink-0 pt-1 sm:block"><ImpactMeter :impact="check.impact" /></span>
      <span class="no-print mt-1 shrink-0 text-ink-soft transition-[transform,color] group-hover:text-ink" :class="open && 'rotate-180'" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </span>
    </button>

    <div v-show="open" :id="panelId" class="pb-6 print:!block print:pb-3" :class="rank ? 'px-4 sm:pr-5 sm:pl-14' : ''">
      <p class="max-w-[68ch] text-[14px] leading-relaxed">{{ advice.why }}</p>
      <div class="no-print mt-4 flex gap-5 border-b border-line text-[14px]" role="tablist" aria-label="改法" @keydown="onTabKey">
        <button
          type="button"
          role="tab"
          :id="`${panelId}-tab-wordpress`"
          :aria-selected="tab === 'wordpress'"
          :aria-controls="`${panelId}-wordpress`"
          :tabindex="tab === 'wordpress' ? 0 : -1"
          class="-mb-px border-b-2 pb-2 pointer-coarse:min-h-11 pointer-coarse:pt-2"
          :class="tab === 'wordpress' ? 'border-accent font-semibold text-ink' : 'border-transparent text-ink-soft hover:text-ink'"
          @click="tab = 'wordpress'"
        >
          WordPress 怎麼改
        </button>
        <button
          type="button"
          role="tab"
          :id="`${panelId}-tab-engineer`"
          :aria-selected="tab === 'engineer'"
          :aria-controls="`${panelId}-engineer`"
          :tabindex="tab === 'engineer' ? 0 : -1"
          class="-mb-px border-b-2 pb-2 pointer-coarse:min-h-11 pointer-coarse:pt-2"
          :class="tab === 'engineer' ? 'border-accent font-semibold text-ink' : 'border-transparent text-ink-soft hover:text-ink'"
          @click="tab = 'engineer'"
        >
          給工程師
        </button>
      </div>
      <ol v-show="tab === 'wordpress'" :id="`${panelId}-wordpress`" role="tabpanel" :aria-labelledby="`${panelId}-tab-wordpress`" class="mt-3 max-w-[68ch] list-decimal space-y-1.5 pl-5 text-[14px] leading-relaxed print:!block">
        <li v-for="(step, i) in advice.wordpress" :key="i">{{ step }}</li>
      </ol>
      <div v-show="tab === 'engineer'" :id="`${panelId}-engineer`" role="tabpanel" :aria-labelledby="`${panelId}-tab-engineer`" class="mt-3 overflow-hidden rounded-md bg-ink print:!block print:border print:border-line-strong print:bg-surface">
        <!-- 複製鈕自成一列，窄螢幕才不會蓋住程式碼 -->
        <div class="no-print flex justify-end px-2 pt-2">
          <button
            type="button"
            class="rounded-sm bg-white/10 px-2 py-0.5 pointer-coarse:min-h-11 pointer-coarse:px-4 text-[12px] text-white hover:bg-white/20"
            @click="copyCode"
          >
            {{ copied ? '已複製' : '複製' }}
          </button>
        </div>
        <pre class="overflow-x-auto px-4 pb-4 pt-1 print:px-3 print:py-2 print:text-[11px] print:leading-normal font-mono text-[12.5px] leading-relaxed text-[#e3ecee] print:whitespace-pre-wrap print:wrap-anywhere print:text-ink"><code>{{ advice.engineer }}</code></pre>
      </div>
    </div>
  </article>
</template>
