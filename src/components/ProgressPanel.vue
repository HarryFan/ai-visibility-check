<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CHECK_ORDER, CHECK_LABELS } from '../../shared/analyze'
import { useCheckStore } from '../stores/check'
import StatusBadge from './StatusBadge.vue'
import BrowserDots from './BrowserDots.vue'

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
  <section class="overflow-hidden rounded-lg border border-line bg-surface">
    <div class="flex items-center gap-3 border-b border-line bg-subtle px-4 py-2.5">
      <BrowserDots />
      <span class="min-w-0 flex-1 truncate text-[13px] text-ink-soft">{{ store.url }}</span>
      <span class="num text-[13px] text-ink-soft">{{ seconds }} 秒</span>
    </div>
    <div class="p-4 sm:p-6">
      <!-- 只朗讀階段變化；秒數每秒更新，不放進朗讀區 -->
      <h2 class="mb-1 font-serif text-[26px] font-medium leading-snug" aria-live="polite">
        {{ store.phase === 'checking' ? '正在讀取網站…' : '整理檢查結果…' }}
      </h2>
      <p class="mb-5 text-[13px] text-ink-soft">讀取網頁、robots.txt、llms.txt 與網站地圖，通常 5～15 秒。</p>
      <ul class="grid gap-x-8 sm:grid-cols-2">
        <li
          v-for="item in items"
          :key="item.id"
          class="flex items-center justify-between gap-3 border-b border-line py-2.5 text-[14px] last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0"
        >
          <span :class="item.check ? 'text-ink' : 'text-ink-soft'">{{ item.label }}</span>
          <StatusBadge v-if="item.check" :status="item.check.status" />
          <span v-else class="h-1.5 w-12 animate-pulse rounded-sm bg-line"><span class="sr-only">檢查中</span></span>
        </li>
      </ul>
    </div>
  </section>
</template>
