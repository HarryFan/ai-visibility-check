<script setup lang="ts">
import type { CheckStatus } from '../../shared/types'
import { STATUS_TEXT } from '../lib/report'

defineProps<{ status: CheckStatus }>()
const style: Record<CheckStatus, string> = {
  pass: 'bg-pass-bg text-pass',
  warn: 'bg-warn-bg text-warn',
  fail: 'bg-fail-bg text-fail',
}
const icon: Record<CheckStatus, string> = { pass: '✓', warn: '!', fail: '✕' }
</script>

<template>
  <span class="inline-flex shrink-0 items-center gap-1 rounded-sm px-2 py-0.5 text-[13px] font-semibold leading-5" :class="style[status]">
    <span aria-hidden="true">{{ icon[status] }}</span>{{ STATUS_TEXT[status] }}
  </span>
</template>
