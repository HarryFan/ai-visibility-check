<script setup lang="ts">
import { DEMO_SITES, XSS_TEST_SITE } from '../../shared/fixtures'
import { useCheckStore } from '../stores/check'

const store = useCheckStore()
</script>

<template>
  <div class="no-print flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]">
    <span class="text-ink-soft">沒有網站可以測？先看<strong class="font-semibold text-ink">示範資料</strong>（虛構網站，不連網）</span>
    <span class="flex flex-wrap gap-2">
      <button
        v-for="s in DEMO_SITES"
        :key="s.id"
        type="button"
        :disabled="store.busy"
        :title="s.note"
        class="rounded-full border border-line-strong bg-surface px-3.5 py-1.5 pointer-coarse:min-h-11 font-medium text-ink transition-colors hover:border-ink-soft hover:bg-subtle disabled:opacity-50"
        @click="store.runDemo(s.id)"
      >
        {{ s.name }}
      </button>
    </span>
    <details class="w-full text-ink-soft">
      <summary class="cursor-pointer select-none pointer-coarse:py-3 hover:text-ink">Demo 用：錯誤與資安情境</summary>
      <div class="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          :disabled="store.busy"
          class="rounded-full border border-dashed border-warn/60 bg-surface px-3 py-1.5 pointer-coarse:min-h-11 text-warn disabled:opacity-50"
          @click="store.runDemo('fail')"
        >
          模擬：網站逾時 → 重試成功
        </button>
        <button
          type="button"
          :disabled="store.busy"
          :title="XSS_TEST_SITE.note"
          class="rounded-full border border-dashed border-fail/60 bg-surface px-3 py-1.5 pointer-coarse:min-h-11 text-fail disabled:opacity-50"
          @click="store.runDemo('xss')"
        >
          {{ XSS_TEST_SITE.name }}
        </button>
      </div>
    </details>
  </div>
</template>
