<script setup lang="ts">
import { ref } from 'vue'
import { ADVICE } from '../../shared/advice'
import type { CheckResult } from '../../shared/types'
import StatusBadge from './StatusBadge.vue'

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
  <article class="print-break rounded-xl border border-line bg-card">
    <button
      type="button"
      class="flex w-full items-start gap-3 p-4 text-left"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="open = !open"
    >
      <span
        v-if="rank"
        class="grid size-7 shrink-0 place-items-center rounded-full bg-sun text-sm font-black text-ink"
        aria-hidden="true"
        >{{ rank }}</span
      >
      <span class="min-w-0 flex-1">
        <span class="flex flex-wrap items-center gap-2">
          <span class="font-bold">{{ check.label }}</span>
          <StatusBadge :status="check.status" />
        </span>
        <!-- 檢查結果來自外部網站，一律用文字插值顯示，不用 v-html -->
        <span class="mt-1 block break-words text-sm text-ink-soft">{{ check.found }}</span>
      </span>
      <span class="no-print mt-1 text-ink-soft transition" :class="open && 'rotate-180'" aria-hidden="true">⌄</span>
    </button>

    <div v-show="open" :id="panelId" class="border-t border-line px-4 pb-4 pt-3 print:!block">
      <p class="text-sm leading-relaxed">{{ advice.why }}</p>
      <div class="no-print mt-3 inline-flex rounded-lg bg-paper p-1 text-sm" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="tab === 'wordpress'"
          class="rounded-md px-3 py-1"
          :class="tab === 'wordpress' ? 'bg-card font-bold shadow-sm' : 'text-ink-soft'"
          @click="tab = 'wordpress'"
        >
          WordPress 怎麼改
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="tab === 'engineer'"
          class="rounded-md px-3 py-1"
          :class="tab === 'engineer' ? 'bg-card font-bold shadow-sm' : 'text-ink-soft'"
          @click="tab = 'engineer'"
        >
          給工程師
        </button>
      </div>
      <ol v-show="tab === 'wordpress'" class="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed print:!block">
        <li v-for="(step, i) in advice.wordpress" :key="i">{{ step }}</li>
      </ol>
      <div v-show="tab === 'engineer'" class="relative mt-3 print:!block">
        <pre class="overflow-x-auto rounded-lg bg-ink p-3 text-xs leading-relaxed text-paper"><code>{{ advice.engineer }}</code></pre>
        <button
          type="button"
          class="no-print absolute right-2 top-2 rounded bg-paper/15 px-2 py-0.5 text-xs text-paper hover:bg-paper/25"
          @click="copyCode"
        >
          {{ copied ? '已複製' : '複製' }}
        </button>
      </div>
    </div>
  </article>
</template>
