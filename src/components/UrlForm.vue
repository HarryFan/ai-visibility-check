<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { normalizeUrl } from '../lib/url'
import { useCheckStore } from '../stores/check'

const store = useCheckStore()
const input = ref('')
const touched = ref(false)
const result = computed(() => normalizeUrl(input.value))
// 跑示範資料時，輸入框跟著顯示示範網址，避免畫面上網址對不起來
watch(
  () => store.url,
  (v) => {
    if (store.source === 'demo' && v) {
      input.value = v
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
    <label for="url" class="mb-2 block text-sm font-semibold text-ink-soft">你的網站網址</label>
    <div class="flex flex-col gap-3 sm:flex-row">
      <input
        id="url"
        v-model="input"
        type="url"
        inputmode="url"
        autocomplete="url"
        placeholder="例如 www.你的網站.com.tw"
        :aria-invalid="!!message"
        aria-describedby="url-help"
        :disabled="store.busy"
        class="min-w-0 flex-1 rounded-xl border-2 bg-card px-4 py-3 text-lg outline-none transition placeholder:text-ink-soft/50 focus:border-ink disabled:opacity-60"
        :class="message ? 'border-bad' : 'border-line'"
        @blur="input && (touched = true)"
      />
      <button
        type="submit"
        :disabled="store.busy"
        class="rounded-xl bg-ink px-6 py-3 text-lg font-bold text-paper transition hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
      >
        {{ store.phase === 'checking' ? '檢查中…' : '開始健檢' }}
      </button>
    </div>
    <p id="url-help" class="mt-2 min-h-6 text-sm" :class="message ? 'text-bad' : 'text-ink-soft'" role="status">
      {{ message || '只讀首頁與 robots.txt 等公開檔案，不會存你的網址。' }}
    </p>
  </form>
</template>
