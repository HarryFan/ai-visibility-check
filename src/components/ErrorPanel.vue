<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useCheckStore } from '../stores/check'

const store = useCheckStore()
const wait = ref(0)
let timer: ReturnType<typeof setInterval> | undefined

watch(
  () => store.error,
  (err) => {
    clearInterval(timer)
    wait.value = err?.code === 'RATE_LIMITED' ? err.retryAfter || 60 : 0
    if (wait.value > 0) {
      timer = setInterval(() => {
        wait.value--
        if (wait.value <= 0) clearInterval(timer)
      }, 1000)
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => clearInterval(timer))

const tips: Record<string, string> = {
  INVALID_URL: '請從瀏覽器網址列直接複製網址再貼上。',
  BLOCKED_HOST: '這個工具只檢查公開網站，公司內網、本機網址不能檢查。',
  TIMEOUT: '網站可能暫時很慢，過一下再試，或先用瀏覽器打開看看。',
  UNREACHABLE: '確認網址有沒有打錯，或網站是不是暫時關閉。',
  TOO_MANY_REDIRECTS: '網站一直轉址，可能是設定問題，請工程師檢查轉址規則。',
  NOT_HTML: '請輸入網站首頁的網址，不是圖片或檔案的網址。',
  HTTP_ERROR: '網站回應錯誤，可能需要登入、或首頁暫時壞掉。',
  RATE_LIMITED: '為了避免被拿來大量掃描別人的網站，每分鐘最多檢查 5 次。',
  NETWORK: '確認網路連線後再試一次。',
  NO_API: '先用下方的示範資料體驗完整流程。',
}

const canRetry = computed(() => !['INVALID_URL', 'BLOCKED_HOST', 'NOT_HTML'].includes(store.error?.code || ''))
</script>

<template>
  <section v-if="store.error" role="alert" class="rounded-2xl border-2 border-bad/30 bg-bad-bg p-5 sm:p-6">
    <h2 class="text-lg font-bold text-bad">檢查沒有完成</h2>
    <p class="mt-1 font-medium">{{ store.error.message }}</p>
    <p class="mt-1 text-sm text-ink-soft">{{ tips[store.error.code] }}</p>
    <div class="mt-4 flex flex-wrap gap-2 no-print">
      <button
        v-if="canRetry"
        type="button"
        :disabled="wait > 0"
        class="rounded-xl bg-ink px-5 py-2.5 font-bold text-paper disabled:cursor-not-allowed disabled:opacity-50"
        @click="store.retry()"
      >
        {{ wait > 0 ? `${wait} 秒後可以再試` : '再試一次' }}
      </button>
      <button type="button" class="rounded-xl border border-ink/30 px-5 py-2.5 font-medium" @click="store.reset()">
        換一個網址
      </button>
      <button
        v-if="store.error.code === 'NO_API'"
        type="button"
        class="rounded-xl border border-ink/30 px-5 py-2.5 font-medium"
        @click="store.runDemo('wp')"
      >
        改用示範資料
      </button>
    </div>
  </section>
</template>
