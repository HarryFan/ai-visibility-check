<script setup lang="ts">
import { computed, ref, useId, useTemplateRef } from 'vue'
import { ADVICE } from '../../shared/advice'
import type { CheckResult } from '../../shared/types'
import { STATUS_TEXT } from '../lib/report'
import StatusBadge from './StatusBadge.vue'

const props = defineProps<{ checks: CheckResult[] }>()
const color = { pass: 'bg-pass', warn: 'bg-warn-mark', fail: 'bg-fail' }

const tipId = useId()
const segments = useTemplateRef<HTMLButtonElement[]>('segments')
/** 目前顯示提示的那一段 */
const active = ref<number | null>(null)
/** 整條只佔一個 Tab 停留點，段與段之間用方向鍵移動 */
const tabStop = ref(0)

const current = computed(() => (active.value === null ? undefined : props.checks[active.value]))
/** 該段中心在整條上的位置（%），提示框對齊用 */
const center = computed(() => {
  const i = active.value ?? 0
  const total = props.checks.reduce((sum, c) => sum + c.weight, 0)
  const before = props.checks.slice(0, i).reduce((sum, c) => sum + c.weight, 0)
  return ((before + props.checks[i].weight / 2) / total) * 100
})

function show(i: number) {
  active.value = i
  tabStop.value = i
}

function onKeydown(e: KeyboardEvent, i: number) {
  const last = props.checks.length - 1
  const next = { ArrowRight: Math.min(i + 1, last), ArrowLeft: Math.max(i - 1, 0), Home: 0, End: last }[e.key]
  if (e.key === 'Escape') active.value = null
  if (next === undefined) return
  e.preventDefault()
  segments.value?.[next]?.focus()
}
</script>

<template>
  <!-- 每一段的寬度＝該項權重，顏色＝狀態：一眼看出分數扣在哪裡 -->
  <div class="relative" @mouseleave="active = null">
    <div class="score-grow flex w-full" role="group" aria-label="各項得分，用左右方向鍵查看">
      <button
        v-for="(c, i) in checks"
        :key="c.id"
        ref="segments"
        type="button"
        class="group h-6 min-w-0 basis-0 px-[1.5px] first:pl-0 last:pr-0 focus-visible:outline-offset-0"
        :style="{ flexGrow: c.weight }"
        :tabindex="i === tabStop ? 0 : -1"
        :aria-label="`${c.label}：${STATUS_TEXT[c.status]}，${c.score}／${c.weight} 分`"
        :aria-describedby="active === i ? tipId : undefined"
        @mouseenter="show(i)"
        @focus="show(i)"
        @blur="active = null"
        @click="show(i)"
        @keydown="onKeydown($event, i)"
      >
        <span
          class="block h-3 transition-transform rounded-[2px] group-first:rounded-l-full group-last:rounded-r-full"
          :class="[color[c.status], active === i && 'scale-y-150']"
        />
      </button>
    </div>

    <template v-if="current">
      <span class="no-print absolute top-[19px] z-20 size-2.5 -translate-x-1/2 rotate-45 bg-ink" :style="{ left: `${center}%` }" aria-hidden="true" />
      <div
        :id="tipId"
        role="tooltip"
        class="no-print absolute top-6 z-20 w-[min(320px,100%)] rounded-md bg-ink p-3.5 text-[13px] leading-relaxed text-white shadow-bar"
        :style="{ left: `clamp(0px, calc(${center}% - 160px), max(0px, calc(100% - 320px)))` }"
      >
        <p class="flex items-start justify-between gap-3">
          <span class="font-bold">{{ current.label }}</span>
          <span class="num shrink-0 text-white/80">{{ current.score }}／{{ current.weight }} 分</span>
        </p>
        <p class="mt-1.5"><StatusBadge :status="current.status" /></p>
        <!-- 來自外部網站，一律當文字顯示 -->
        <p class="mt-1.5 wrap-anywhere text-white/85">{{ current.found }}</p>
        <p v-if="current.status !== 'pass'" class="mt-2 border-t border-white/20 pt-2">
          <span class="font-bold">怎麼改：</span>{{ ADVICE[current.id].short }}
        </p>
      </div>
    </template>
  </div>
</template>
