<script setup lang="ts">
import { DEMO_SITES, XSS_TEST_SITE } from '../../shared/fixtures'
import { useCheckStore } from '../stores/check'

const store = useCheckStore()
</script>

<template>
  <div class="no-print">
    <p class="mb-2 text-sm text-ink-soft">
      沒有網站可以測？用<strong class="text-ink">示範資料</strong>看看（虛構網站，不連網）：
    </p>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="s in DEMO_SITES"
        :key="s.id"
        type="button"
        :disabled="store.busy"
        :title="s.note"
        class="rounded-full border border-line bg-card px-3 py-1.5 text-sm transition hover:border-ink disabled:opacity-50"
        @click="store.runDemo(s.id)"
      >
        {{ s.name }}
      </button>
    </div>
    <details class="mt-3 text-sm text-ink-soft">
      <summary class="cursor-pointer select-none">Demo 用：錯誤與資安情境</summary>
      <div class="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          :disabled="store.busy"
          class="rounded-full border border-dashed border-warn px-3 py-1.5 text-warn disabled:opacity-50"
          @click="store.runDemo('fail')"
        >
          模擬：網站逾時 → 重試成功
        </button>
        <button
          type="button"
          :disabled="store.busy"
          :title="XSS_TEST_SITE.note"
          class="rounded-full border border-dashed border-bad px-3 py-1.5 text-bad disabled:opacity-50"
          @click="store.runDemo('xss')"
        >
          {{ XSS_TEST_SITE.name }}
        </button>
      </div>
    </details>
  </div>
</template>
