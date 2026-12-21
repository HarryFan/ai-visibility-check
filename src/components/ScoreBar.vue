<script setup lang="ts">
import type { CheckResult } from '../../shared/types'
import { STATUS_TEXT } from '../lib/report'

defineProps<{ checks: CheckResult[] }>()
const color = { pass: 'bg-pass', warn: 'bg-[#d9a23a]', fail: 'bg-fail' }
</script>

<template>
  <!-- 每一段的寬度＝該項權重，顏色＝狀態：一眼看出分數扣在哪裡 -->
  <div class="flex h-3 w-full gap-0.5 overflow-hidden rounded-sm" aria-hidden="true">
    <span
      v-for="c in checks"
      :key="c.id"
      class="h-full first:rounded-l-sm last:rounded-r-sm"
      :class="color[c.status]"
      :style="{ flexGrow: c.weight }"
      :title="`${c.label}：${STATUS_TEXT[c.status]}（${c.score}／${c.weight} 分）`"
    />
  </div>
</template>
