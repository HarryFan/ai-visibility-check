<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { normalizeUrl } from '../lib/url'
import { useCheckStore } from '../stores/check'
import BrowserDots from './BrowserDots.vue'

const store = useCheckStore()
const input = ref('')
const touched = ref(false)
const result = computed(() => normalizeUrl(input.value))
// 跑示範資料時，輸入框跟著顯示示範網址，避免畫面上網址對不起來
// 同一個示範按第二次時 url 不會變，所以改看「開始檢查」這個時間點
watch(
  () => store.phase,
  (phase) => {
    if (phase === 'checking' && store.source === 'demo' && store.url) {
      input.value = store.url
      touched.value = false
    }
  },
)
const message = computed(() => (touched.value && !result.value.ok ? result.value.message : ''))

function submit() {
  touched.value = true
  if (!result.value.ok || store.busy) return
  input.value = result.value.url
  store.runLive(result.value.url)
}
</script>

<template>
  <form class="no-print" novalidate @submit.prevent="submit">
    <label for="url" class="mb-2 block text-[13px] font-semibold text-ink-soft">你的網站網址</label>
    <div
      class="relative flex flex-col gap-2 overflow-hidden rounded-bar border bg-surface p-2.5 shadow-[var(--shadow-bar)] transition-[border-color,box-shadow] sm:flex-row sm:items-center"
      :class="message ? 'border-fail' : 'border-line-strong has-[input:focus]:border-accent has-[input:focus]:ring-3 has-[input:focus]:ring-accent-soft'"
    >
      <div class="flex min-w-0 flex-1 items-center gap-3 px-2">
        <BrowserDots />
        <input
          id="url"
          v-model="input"
          type="url"
          inputmode="url"
          autocomplete="url"
          autocapitalize="none"
          enterkeyhint="go"
          spellcheck="false"
          placeholder="www.你的網站.com.tw"
          :aria-invalid="!!message"
          aria-describedby="url-help"
          :disabled="store.busy"
          class="min-w-0 flex-1 bg-transparent py-2.5 text-[17px] outline-none placeholder:text-ink-soft/60 focus-visible:outline-none disabled:opacity-60"
          @blur="input && (touched = true)"
        />
      </div>
      <button
        type="submit"
        :disabled="store.busy"
        class="h-11 shrink-0 rounded-md bg-action px-6 text-[15px] font-semibold text-white transition-colors hover:bg-action-deep disabled:cursor-wait disabled:opacity-70"
      >
        {{ store.phase === 'checking' ? '檢查中…' : '開始健檢' }}
      </button>
      <span v-if="store.phase === 'checking'" class="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" aria-hidden="true">
        <span class="scanline block h-full w-1/4 bg-accent" />
      </span>
    </div>
    <p id="url-help" class="mt-2 min-h-6 text-[13px]" :class="message ? 'font-medium text-fail' : 'text-ink-soft'" role="status">
      {{ message || '只讀你輸入的這一頁與 robots.txt 等公開檔案，不會存你的網址。' }}
    </p>
  </form>
</template>
