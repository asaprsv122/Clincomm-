# ClinComm · 完整專案

> Evidence-based simulated patient training for clinical communication, across specialties.
> AI 模擬病人 · 學生端 + 教師端雙模式 · 可本機跑、可線上部署、可打包成桌面 app。

---

## 目錄

1. [專案長什麼樣](#1-專案長什麼樣)
2. [5 分鐘快速啟動](#2-5-分鐘快速啟動)
3. [設定 API(三選一)](#3-設定-api三選一)
4. [部署到 Cloudflare](#4-部署到-cloudflare)
5. [打包成桌面 app(Electron)](#5-打包成桌面-app)
6. [常見問題](#6-常見問題)
7. [檔案結構說明](#7-檔案結構說明)

---

## 1. 專案長什麼樣

```
clincomm/
├── package.json               — 所有依賴 + 指令
├── vite.config.js             — Vite 設定(React + Electron 相容)
├── index.html                 — 入口 HTML
├── .env.example               — 環境變數範本(複製成 .env 使用)
├── .gitignore                 — git 忽略清單(保護 .env)
├── wrangler.toml              — Cloudflare Worker 設定
├── README.md                  — 這個檔案
│
├── src/
│   ├── main.jsx               — React 入口 + storage shim + fetch interceptor
│   ├── App.jsx                — 學生端 app(clincomm.jsx 原檔)
│   └── Educator.jsx           — 教師端 console(原檔)
│
├── worker/
│   └── index.js               — Cloudflare Worker 程式碼(API proxy)
│
├── electron/
│   └── main.cjs               — Electron main process
│
├── public/
│   └── favicon.svg            — 瀏覽器分頁圖示
│
└── build/                     — (放 Electron 打包用 icon,見第 5 節)
```

**兩個網址 vs 一套程式**

- `http://localhost:5173/` → 學生端(default)
- `http://localhost:5173/?mode=educator` → 教師 console

兩個版本共用同一個 React app,靠 URL 參數切換。

---

## 2. 5 分鐘快速啟動

前置需求:**Node.js LTS(v20 以上)**。從 [nodejs.org](https://nodejs.org/) 下載安裝。

```bash
# 1. 解壓這個 zip,用終端機進到資料夾
cd clincomm

# 2. 安裝所有依賴(約 2 分鐘)
npm install

# 3. 複製環境變數範本,然後編輯 .env
cp .env.example .env
# (Windows 用 `copy .env.example .env`)

# 4. 打開 .env,填上 VITE_ANTHROPIC_KEY(見下一節取得 key)

# 5. 啟動開發 server
npm run dev
```

瀏覽器自動開 `http://localhost:5173`,應該看到 hero 頁面、點 Get started 就能玩完整 app。

**驗證一下:**

- 選 James 的 ER panic attack
- 打 "You're not dying, calm down"
- ECG 會升高、James 繼續喘 → 代表 API 通了
- 打 "Breathe with me, slow in through the nose" → ECG 降下來

如果 James 只回 `(silence)`,表示 API 沒接上,看第 6 節除錯。

---

## 3. 設定 API(三選一)

ClinComm 需要呼叫 Claude API。三個選項選一個:

### 選項 A · 直接呼叫(最快,只限本機)

到 [console.anthropic.com](https://console.anthropic.com) 申請 API key(會長得像 `sk-ant-api03-xxxx...`)。
**強烈建議**同時到那邊設月上限(例如 USD 20),防止 key 被盜用時損失失控。

編輯 `.env`,取消註解並填入:

```bash
VITE_ANTHROPIC_KEY=sk-ant-api03-你的key
```

**⚠ 這個 key 會被 build 進 JavaScript bundle。**
→ 不要把 build 後的 `dist/` 部署到公開網站
→ 不要把 build 後的 USB 給不信任的人
→ 不要把 `.env` 推上 GitHub(.gitignore 已處理)

**適合:** 自己本機開發 + 展場用自己的筆電 demo

### 選項 B · Cloudflare Worker proxy(適合公開分享)

看第 4 節完整步驟。一句話版本:Worker 幫你藏 key,前端呼叫 Worker,Worker 呼叫 Anthropic。適合部署網站 + 評審回家繼續玩 + 給同學用。

### 選項 C · 兩個都設(開發最方便)

`.env` 裡同時填 `VITE_API_URL` 和 `VITE_ANTHROPIC_KEY`。程式會優先用 Worker proxy,Worker 壞掉才走直連。

---

## 4. 部署到 Cloudflare

**產出:** 兩個公開 URL,一個是 React app(`clincomm.pages.dev`),一個是 API proxy(`clincomm-proxy.workers.dev`)。

### 4.1 部署 Worker(API proxy)

```bash
# 1. 全域安裝 wrangler
npm install -g wrangler

# 2. 登入 Cloudflare(會開瀏覽器授權)
wrangler login

# 3. 把 API key 存成 Cloudflare secret(不會進入 git、不會在前端)
wrangler secret put ANTHROPIC_KEY
# 跳出提示時,貼上 sk-ant-... key

# 4. 部署 Worker
npm run worker:deploy
```

輸出結尾會告訴你 URL:

```
Published clincomm-proxy (X.XX sec)
  https://clincomm-proxy.你的帳號.workers.dev
```

把這個 URL 複製。

### 4.2 測試 Worker 通不通

```bash
curl -X POST https://clincomm-proxy.你的帳號.workers.dev \
  -H "Content-Type: application/json" \
  -d '{"model":"claude-sonnet-4-20250514","max_tokens":50,"messages":[{"role":"user","content":"say hi"}]}'
```

應該收到 JSON 回應。如果回 `{"error":...}` 表示 ANTHROPIC_KEY 沒設好,重跑 `wrangler secret put ANTHROPIC_KEY`。

### 4.3 前端指向 Worker

編輯 `.env`:

```bash
# 註解掉(或刪除)VITE_ANTHROPIC_KEY
# VITE_ANTHROPIC_KEY=...

# 填入 Worker URL
VITE_API_URL=https://clincomm-proxy.你的帳號.workers.dev
```

重新 `npm run dev`,確認能跑。然後 build:

```bash
npm run build
```

產出在 `dist/`。

### 4.4 部署 dist/ 到 Cloudflare Pages

**最簡單的方法:直接用 wrangler 拖進去**

```bash
npx wrangler pages deploy dist --project-name=clincomm
```

第一次會問你要 "Create a new project" → yes → 指定 production branch 名稱(填 `main` 就好)。
部署完會給你 URL,類似 `https://clincomm.pages.dev`。

**或用 GitHub 自動部署(建議)**

1. 把專案 push 到 GitHub(任何 private repo 都可以)
2. Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git
3. 選你的 repo
4. Build command: `npm run build`
5. Build output directory: `dist`
6. Environment variables(左側):加 `VITE_API_URL` = Worker URL
7. 按 Save and Deploy

之後每次 git push,Cloudflare 都會自動重 build 部署。

### 4.5 測試

- 打開 `https://clincomm.pages.dev/` → 學生版
- 打開 `https://clincomm.pages.dev/?mode=educator` → 教師版
- 跑一個完整 session
- 到 Cloudflare Dashboard → Workers → clincomm-proxy → Metrics 看請求數

這個 URL **印成 QR code 放攤位海報**。評審回家繼續玩的最短路徑。

---

## 5. 打包成桌面 app

**重要警告:** Electron app 產出約 **150–200 MB**。而且就算打包成桌面 app,**仍然需要網路**連到 Worker proxy。唯一優點是「看起來像真正的產品」。如果你不是一定要,建議跳過這節。

### 5.1 準備 icon(可選,跳過會用預設)

到任何設計工具做 512×512 PNG,然後用 [cloudconvert.com](https://cloudconvert.com) 轉:

```
build/icon.png     — Linux (512×512 PNG)
build/icon.icns    — macOS (從 PNG 轉)
build/icon.ico     — Windows (從 PNG 轉)
```

### 5.2 開發模式(邊改邊看)

```bash
npm run electron:dev
```

會同時起 Vite dev server + Electron 視窗。

### 5.3 打包

**只能在對應平台打包對應格式:**

```bash
# Windows(產出 .exe installer)
npm run electron:build:win

# macOS(產出 .dmg)
npm run electron:build:mac

# 所有平台都能打(會依當前作業系統決定)
npm run electron:build
```

產出在 `release/` 資料夾:

```
release/
├── ClinComm Setup 1.0.0.exe     — Windows installer(~180 MB)
├── ClinComm-1.0.0.dmg           — macOS disk image(~180 MB)
└── ClinComm-1.0.0.AppImage      — Linux
```

### 5.4 未簽章警告

- **Windows:** 第一次執行會跳 SmartScreen,要點「更多資訊 → 仍要執行」
- **macOS:** 會說「無法驗證開發者」,要右鍵 → 打開(第一次)

這是因為你沒付 Apple 開發者會員費(NT$3,000/年)和 Windows 程式碼簽章憑證。比賽展場用沒差,自己電腦執行沒問題。

---

## 6. 常見問題

### Q. `npm install` 卡很久 / 有 warning

正常。lucide-react 和 recharts 比較大,第一次裝約 2 分鐘。看到紅色 ERROR 才是壞掉,yellow WARN 可以忽略。

### Q. 網頁打開是白的

1. 開瀏覽器 DevTools(F12) → Console 看有沒有紅字
2. 看 Network tab 看哪個資源 404

最常見是 `.env` 沒建。`cp .env.example .env`。

### Q. 病人一直回 `(silence)`

API 沒接上。依序檢查:

```bash
# 1. .env 確實有填入 key 或 URL
cat .env

# 2. 開 DevTools Console,看有沒有 [ClinComm] 的 config 訊息
#    (main.jsx 裡的 console.log)

# 3. 看 Network tab,找對 api.anthropic.com 或你 Worker URL 的 POST
#    看 HTTP status code:
#       401 → key 無效或過期
#       429 → 被 rate limit
#       500 → Worker 內部錯誤
#       CORS error → Worker CORS header 沒設
```

### Q. Worker 部署後 curl 測試 500 錯誤

99% 是 `wrangler secret put ANTHROPIC_KEY` 沒真的跑,或 key 打錯。重新跑一次,貼 key 時**不要**加引號。

### Q. Electron 視窗白屏

1. 有 `npm run build` 過嗎?dist/ 要存在
2. `vite.config.js` 裡 `base: './'` 有嗎?(已經幫你設好)
3. Electron 視窗 Ctrl+Shift+I 看 console

### Q. 語音輸入/輸出沒作用

- **輸入(SpeechRecognition):** 只在 Chrome、Edge、Safari 支援。Firefox 不行
- **輸出(SpeechSynthesis):** 大部分瀏覽器支援,但某些 OS 預設沒裝語音,到系統設定 → 語音 → 新增語音

### Q. 我只想要一個 HTML 檔,不想裝 node

```bash
npm install
npm run build
```

然後整個 `dist/` 資料夾就是你要的東西。把 `dist/` 放 USB,用 Chrome 打開 `dist/index.html` 即可。
**但注意:** 由於 browser 安全限制,某些功能(特別是 SpeechRecognition)在 `file://` 協議下可能失效。建議改成:

```bash
# 在 dist/ 目錄跑一個本機 server
cd dist
npx serve
# 打開瀏覽器到 http://localhost:3000
```

---

## 7. 檔案結構說明

### 已經幫你設好,不用動的:

- **`src/App.jsx`** — 學生端 app。**不要動**,就是原本 artifact 的 jsx,我透過 main.jsx 幫它接好本機環境
- **`src/Educator.jsx`** — 教師端 console。同上,**不要動**
- **`src/main.jsx`** — React 入口。這裡包含:
  - `window.storage` shim(用 localStorage 模擬 Claude artifact 的 storage API)
  - `fetch` interceptor(把所有 api.anthropic.com 的呼叫重導到你設的 URL)
  - URL 路由(`?mode=educator` 切換)
- **`vite.config.js`** — `base: './'` 讓它在 Electron / USB file:// 都能跑
- **`worker/index.js`** — Cloudflare Worker 程式碼,含 rate limit + CORS

### 你可能會改的:

- **`.env`** — 你的 API 設定
- **`package.json`** 的 `build.appId` 和 `productName` — 如果想改桌面 app 名稱
- **`wrangler.toml`** 的 `name` — 如果想改 Worker subdomain

### 如果要改 scenario:

所有 12 個病人 persona 在 `src/App.jsx` 的 `SCENARIOS` 陣列裡。改 persona 字串就是改病人行為。

---

## License

本專案為國際發明展參賽作品。保留所有權利。

Powered by Anthropic Claude. Clinical advisors: in recruitment.

---

**Good luck at the competition. 加油。**
