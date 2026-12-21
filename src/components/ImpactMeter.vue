<script setup lang="ts">
import type { Impact } from '../../shared/types'

const props = defineProps<{ impact: Impact }>()
const level = { high: 3, medium: 2, low: 1 }[props.impact]
const text = { high: '影響高', medium: '影響中', low: '影響低' }[props.impact]
</script>

<template>
  <span class="inline-flex items-center gap-1.5 text-[13px] text-ink-soft" :title="text">
    <span class="flex items-end gap-0.5" aria-hidden="true">
      <span v-for="i in 3" :key="i" class="w-1 rounded-sm" :class="[i <= level ? 'bg-ink' : 'bg-line', ['h-1.5', 'h-2.5', 'h-3.5'][i - 1]]" />
    </span>
    <span>{{ text }}</span>
  </span>
</template>
