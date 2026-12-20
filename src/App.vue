<script setup lang="ts">
import { useCheckStore } from './stores/check'
import UrlForm from './components/UrlForm.vue'
import DemoPicker from './components/DemoPicker.vue'
import ProgressPanel from './components/ProgressPanel.vue'
import ErrorPanel from './components/ErrorPanel.vue'
import ReportView from './components/ReportView.vue'

const store = useCheckStore()
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-8 sm:py-14">
    <header class="mb-8">
      <p class="mb-3 inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1 text-xs font-bold tracking-wide text-sun">
        AI 搜尋能見度健檢
      </p>
      <h1 class="text-4xl font-black leading-tight sm:text-5xl">AI 看得到你嗎？</h1>
      <p class="mt-3 text-lg leading-relaxed text-ink-soft">
        輸入網址，一分鐘看懂 ChatGPT、Gemini、Perplexity 這類 AI 搜尋讀不讀得懂你的網站，以及先改哪三件事。
      </p>
    </header>

    <main class="space-y-6">
      <div class="space-y-5 rounded-2xl border border-line bg-card p-5 sm:p-6 no-print">
        <UrlForm />
        <div class="border-t border-line pt-4">
          <DemoPicker />
        </div>
      </div>

      <ProgressPanel v-if="store.phase === 'checking' || store.phase === 'revealing'" :key="store.url" />
      <ErrorPanel v-else-if="store.phase === 'error'" />
      <ReportView v-else-if="store.phase === 'done' && store.report" />
    </main>

    <footer class="no-print mt-12 border-t border-line pt-6 text-xs leading-relaxed text-ink-soft">
      <p>只檢查首頁與 robots.txt、llms.txt、sitemap 等公開檔案；不存網址、不存結果、不需要登入。</p>
      <p class="mt-1">檢查結果是規則判斷，不代表 AI 一定會推薦或不推薦你。© 2026 范綱栓，保留所有權利。</p>
    </footer>
  </div>
</template>
