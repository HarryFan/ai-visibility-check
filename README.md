# AI 看得到你嗎？｜網站 AI 搜尋能見度健檢

輸入網址，一分鐘看懂 ChatGPT、Gemini、Perplexity 這類 AI 搜尋讀不讀得懂你的網站，以及先改哪三件事。

給台灣的小品牌、工作室老闆用：白話中文、每一項附「WordPress 怎麼改」和「給工程師」的程式碼，報告可以直接轉給接案工程師。

> 彩虹小馬工作室 CHRISTY LOVE 工程師初試作品（前端方向）。程式全部本次新寫；檢查項目參考我替自己部落格做 AI 搜尋優化的經驗。
>
> © 2026 范綱栓，保留所有權利。僅授權本次招募評估使用，未經同意不得商用、改作或散布，詳見 [LICENSE](LICENSE)。

## 功能

| 流程 | 說明 |
| --- | --- |
| 輸入網址 | 前端即時檢查格式並告訴你怎麼修（少了 `.com`、有空白、不是 http/https） |
| 檢查中 | 列出 11 個檢查項目與經過秒數，結果回來後逐項顯示 |
| 結果 | 總分（滿分 100）＋每項「通過／建議改善／未通過」與實際看到的狀況 |
| 先改這三項 | 依扣分多寡排序，附白話原因、WordPress 步驟、給工程師的程式碼（可複製） |
| 匯出 | 複製成 Markdown，或列印／存成 PDF |
| 失敗 | 逾時、連不上、被限流（倒數後才能重試）、檢查服務沒啟動，都有原因與下一步 |

### 11 項檢查

AI 爬蟲有沒有被擋（robots.txt，分「搜尋用」與「訓練用」爬蟲）、不靠 JavaScript 看得到的文字量、網頁標題、網頁描述、JSON-LD 結構化資料、網站語系（中文內容卻標成英文會抓出來）、H1／H2 標題階層、canonical、Open Graph、sitemap、llms.txt。

### 示範資料（Mock）

首頁有 3 個虛構網站（網域用保留的 `.example`），畫面會標示「示範資料」。示範模式跟正式檢查用**同一支** `analyze()`，差別只在資料來源，所以 Demo 不靠網路也跑得動。另有兩個 Demo 情境：

- **模擬：網站逾時 → 重試成功**：錯誤恢復流程
- **資安測試頁**：網頁標題、描述、canonical 都夾帶惡意 HTML，驗證畫面只會顯示成文字

## 技術與架構

Vue 3 + TypeScript + Vite + Tailwind CSS 4 + Pinia，後端是一支 Netlify Function。

```
src/                     前端
  components/            UrlForm、ProgressPanel、ErrorPanel、ReportView、CheckItem…
  stores/check.ts        Pinia：idle → checking → revealing → done / error
  lib/api.ts             呼叫 /api/check，把各種失敗整理成使用者看得懂的錯誤
  lib/url.ts             前端格式檢查（只負責提示，不負責安全）
shared/                  前後端共用
  analyze.ts             11 項檢查的核心邏輯（純函式、不連網，方便測試）
  robots.ts              robots.txt 解析
  advice.ts              每項的白話說明與改法（範本文字）
  fixtures.ts            示範資料
server/                  只在後端執行
  ssrf.ts                網址與 IP 檢查
  safeFetch.ts           安全抓網頁：限時間、大小、轉址次數
  runCheck.ts            抓首頁、robots.txt、llms.txt、sitemap
  rateLimit.ts           程式層限流（第二道）
netlify/functions/check.ts   POST /api/check，平台層限流（第一道）
tests/                   Vitest，50 個測試
```

**為什麼一定要有後端**：瀏覽器不能直接讀別人的網站（CORS 會擋），所以抓網頁一定要經過伺服器。

**為什麼不用 Nuxt**：使用者只會看到一頁工具頁，不需要 SSR；需要伺服器的部分只有「抓網頁」，一支函式就夠，部署也最單純。

**為什麼不接真的 AI**：白話說明用範本文字，結果穩定、可以測試、不需要 API 金鑰，也沒有金鑰外洩風險。之後要接 AI 改寫，只要在函式裡加一步，金鑰放 Netlify 環境變數。

## 本機執行

需要 Node.js 20 以上。

```bash
npm install
npm test            # 50 個測試
npm run dev         # 只跑前端：可以用示範資料；按「開始健檢」會提示檢查服務沒啟動
npx netlify dev     # 前端＋函式一起跑，可以檢查真實網站（http://localhost:8888）
npm run build       # 型別檢查＋打包
```

## 部署到 Netlify

1. 把專案推到 GitHub。
2. Netlify → Add new site → Import from Git，選這個 repo。
3. `netlify.toml` 已經設定好建置指令、輸出資料夾、函式位置與安全標頭，不用另外填。
4. 不需要任何環境變數。

## 資安

完整紀錄（含實測步驟與結果）在 [docs/AI使用與資安紀錄.md](docs/AI使用與資安紀錄.md)。

| 風險 | 防護 | 驗證方式 | 結果 |
| --- | --- | --- | --- |
| SSRF：輸入內網網址，把伺服器當跳板 | 只准 http/https 與 80/443 port、擋帳密網址與 localhost 類主機名；**連線那一刻**檢查 DNS 解析出的每個 IP（防 DNS 指向內網）；每次轉址重新檢查；最多轉址 3 次、8 秒、1.5 MB | 測試 `127.0.0.1`、`169.254.169.254`、`[::1]`、`[::ffff:127.0.0.1]`、`2130706433`、`0x7f.1`、`localhost.` 等 14 種寫法，以及 API 實際回應 | ✅ 全部回 400 `BLOCKED_HOST`，沒有發出請求 |
| XSS：被檢查的網站夾帶惡意 HTML | 外部內容一律用 `{{ }}` 當文字顯示，全專案沒有 `v-html`；CSP 只允許自己的腳本 | 資安測試頁（標題含 `<img onerror>`、描述含 `<script>`、canonical 是 `javascript:`），用 Playwright 桌機與手機各跑一次並監聽彈窗 | ✅ 原樣顯示成文字，0 個彈窗 |
| 濫用：被拿來大量掃描別人的網站 | Netlify 平台層限流（每 IP 每分鐘 5 次）＋程式層限流；只抓首頁與固定幾個公開檔案 | API 測試連續送 6 次 | ✅ 第 6 次回 429 與 `Retry-After`，前端倒數後才能重試 |
| 金鑰外洩 | 產品不需要任何金鑰；`.env` 列在 `.gitignore` | 搜尋 `dist/` 建置產物 | ✅ 沒有金鑰字樣 |

**哪些一定要在後端做**：擋內網網址、限流、限制抓取大小與時間。前端的檢查（網址格式）只是提示，使用者打開開發者工具就能繞過，直接呼叫 API。

## 已知限制

- 只檢查首頁，不爬整站。
- 頁面編碼假設 UTF-8（Big5 舊網站的中文可能讀成亂碼）。
- robots.txt 解析是簡化版，只判斷爬蟲能不能讀首頁。
- 程式層限流存在函式記憶體裡，不同函式實例不共用；主要靠 Netlify 平台層限流。
- 分數是規則判斷，不代表 AI 一定會推薦或不推薦這個網站。

## 授權

© 2026 范綱栓（FAN KANG SHUAN），保留所有權利。

本專案僅授權彩虹小馬工作室於本次招募評估期間閱讀、執行與測試；未經作者書面同意，不得用於商業用途，也不得重製、改作、散布，或以此開發相同、類似的產品。完整條款見 [LICENSE](LICENSE)。
