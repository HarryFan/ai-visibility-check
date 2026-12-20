<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CHECK_ORDER, CHECK_LABELS } from '../../shared/analyze'
import { useCheckStore } from '../stores/check'
import StatusBadge from './StatusBadge.vue'

const store = useCheckStore()
const seconds = ref(0)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => (timer = setInterval(() => seconds.value++, 1000)))
onBeforeUnmount(() => clearInterval(timer))

const items = computed(() =>
  CHECK_ORDER.map((id, i) => {
    const done = store.phase === 'revealing' && i < store.revealed
    return { id, label: CHECK_LABELS[id], check: done ? store.report?.checks[i] : undefined }
  }),
)
</script>

<template>
  <section aria-live="polite" class="rounded-2xl border border-line bg-card p-5 sm:p-6">
    <div class="mb-4 flex items-baseline justify-between gap-3">
      <h2 class="text-lg font-bold">
        {{ store.phase === 'checking' ? '正在讀取網站…' : '整理檢查結果…' }}
      </h2>
      <span class="text-sm tabular-nums text-ink-soft">{{ seconds }} 秒</span>
    </div>
    <p class="mb-4 truncate text-sm text-ink-soft">{{ store.url }}</p>
    <ul class="grid gap-2 sm:grid-cols-2">
      <li
        v-for="item in items"
        :key="item.id"
        class="flex items-center justify-between gap-3 rounded-lg bg-paper px-3 py-2 text-sm"
      >
        <span>{{ item.label }}</span>
        <StatusBadge v-if="item.check" :status="item.check.status" />
        <span v-else class="h-2 w-10 animate-pulse rounded-full bg-line" aria-label="檢查中" />
      </li>
    </ul>
  </section>
</template>
