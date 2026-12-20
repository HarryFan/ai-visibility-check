<script setup lang="ts">
import type { CheckStatus } from '../../shared/types'
import { STATUS_TEXT } from '../lib/report'

defineProps<{ status: CheckStatus }>()
const style: Record<CheckStatus, string> = {
  pass: 'bg-ok-bg text-ok',
  warn: 'bg-warn-bg text-warn',
  fail: 'bg-bad-bg text-bad',
}
const icon: Record<CheckStatus, string> = { pass: '✓', warn: '!', fail: '✕' }
</script>

<template>
  <span class="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold" :class="style[status]">
    <span aria-hidden="true">{{ icon[status] }}</span>{{ STATUS_TEXT[status] }}
  </span>
</template>
