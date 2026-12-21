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
      class="group flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-canvas/60 sm:px-5"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="open = !open"
    >
      <span
        v-if="rank"
        class="num mt-0.5 grid size-6 shrink-0 place-items-center rounded-sm bg-ink text-[13px] font-bold text-white"
        aria-hidden="true"
        >{{ rank }}</span
      >
      <span class="min-w-0 flex-1">
        <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="text-[16px] font-bold">{{ check.label }}</span>
          <StatusBadge :status="check.status" />
        </span>
        <!-- 檢查結果來自外部網站，一律用文字插值顯示，不用 v-html -->
        <span class="mt-1 block break-words text-[14px] text-ink-soft">{{ check.found }}</span>
      </span>
      <span class="hidden shrink-0 pt-1 sm:block"><ImpactMeter :impact="check.impact" /></span>
      <span class="no-print mt-1 shrink-0 text-ink-soft transition-transform" :class="open && 'rotate-180'" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </span>
    </button>

    <div v-show="open" :id="panelId" class="px-4 pb-5 sm:px-5 print:!block" :class="rank ? 'sm:pl-14' : ''">
      <p class="max-w-[68ch] text-[14px] leading-relaxed">{{ advice.why }}</p>
      <div class="no-print mt-4 flex gap-5 border-b border-line text-[14px]" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="tab === 'wordpress'"
          class="-mb-px border-b-2 pb-2"
          :class="tab === 'wordpress' ? 'border-cobalt font-bold text-ink' : 'border-transparent text-ink-soft hover:text-ink'"
          @click="tab = 'wordpress'"
        >
          WordPress 怎麼改
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="tab === 'engineer'"
          class="-mb-px border-b-2 pb-2"
          :class="tab === 'engineer' ? 'border-cobalt font-bold text-ink' : 'border-transparent text-ink-soft hover:text-ink'"
          @click="tab = 'engineer'"
        >
          給工程師
        </button>
      </div>
      <ol v-show="tab === 'wordpress'" class="mt-3 max-w-[68ch] list-decimal space-y-1.5 pl-5 text-[14px] leading-relaxed print:!block">
        <li v-for="(step, i) in advice.wordpress" :key="i">{{ step }}</li>
      </ol>
      <div v-show="tab === 'engineer'" class="relative mt-3 print:!block">
        <pre class="overflow-x-auto rounded-md bg-ink p-4 pr-16 font-mono text-[12.5px] leading-relaxed text-[#e6e9f2]"><code>{{ advice.engineer }}</code></pre>
        <button
          type="button"
          class="no-print absolute right-2 top-2 rounded-sm bg-white/10 px-2 py-0.5 text-[12px] text-white hover:bg-white/20"
          @click="copyCode"
        >
          {{ copied ? '已複製' : '複製' }}
        </button>
      </div>
    </div>
  </article>
</template>
