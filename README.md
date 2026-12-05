# line-mini-app

正式業務上下文從 Account 與 IAM 開始。登入後，同源呼叫 `POST /api/account/read-account` 並傳送 `{}`，即可取得本人帳號識別及建立時間。指定其他帳號會回傳 403。[功能契約](docs/features/account.read-account.md)


以 TanStack Start 建立的全端 TypeScript 腳手架，內含 DDD 六邊形上下文、LINE Messaging API、LINE MINI App 與 shadcn/ui（Base UI）。預設提供基礎首頁與 LINE webhook；功能由專案的決策契約生成。[架構與新增功能指引](docs/architecture/strategy.md)

## 快速開始

準備 Git、Bash、Node.js 24、Java 21+ 與 pnpm 11.25.0。首次啟動會下載缺少的 Firebase CLI 與模擬器。

```sh
git clone https://github.com/963sup/app-line-mini.git
cd app-line-mini
pnpm install --frozen-lockfile
pnpm dev
```

開啟終端顯示的 Local 網址，以本機測試帳戶登入。

## LINE 聊天與 webhook 本機測試

功能決策設 `chat.format` 為 `flex` 即可生成摘要卡片。自訂聊天 adapter 可用官方 `messagingApi.FlexMessage` 指定 `ChatEntry.publicReply`。Flex、純文字與 Quick Reply 都經過相同的持久收件匣，本機 HTTP 模擬器會輸出 SDK 送達的回覆 JSON。

Messaging API 使用獨立的本機 webhook 測試模式。將合成事件的原始本文以 `local-webhook-test-secret` 做 HMAC-SHA256，將 Base64 值放入 `x-line-signature`，POST 到本機的 `/api/line/webhook`。已註冊事件會進入獨立的 mock 收件匣。另開終端執行 `pnpm line:worker:mock` 即可處理佇列。若要讓開發伺服器與 worker 共用受眾、通知 token 及選單狀態，先執行 `pnpm line:simulator`，在兩個程序的環境設定它印出的 `LINE_MOCK_PLATFORM_URL`。預設空目錄接受 LINE Verify 與已簽章的空批次。Rich Menu 預覽在尚無入口時輸出 `null`。

## 平台登入與 Session

正式模式會將 LIFF 驗證取得的 LINE ID token 送到同源的 `POST /api/firebase-token`。伺服器驗證 LINE 身分並簽發該使用者 UID 的 Firebase custom token。瀏覽器登入 Firebase 後，透過 `POST /api/firebase-session` 建立 HttpOnly Cookie。用例以 `Principal.subject` 執行資源授權。登入 scope 為 `openid`，需要顯示 LINE 個人資料時另啟用 `profile`。[LINE 身分驗證](https://developers.line.biz/en/docs/liff/using-user-profile/) · [Firebase 整合](src/integrations/firebase/README.md)

| 環境 | 身分與資料 |
|---|---|
| `pnpm dev` | 本機 LINE 測試身分，連接 Auth、Firestore、Storage Emulator。 |
| `pnpm dev:line` 或正式建置 | 真實 LINE 與 Firebase Auth，業務資料使用 Cloud Firestore。 |

正式入口的切換與驗收方式見 [Firebase-first 切換驗收](docs/architecture/firebase-migration.md)。

## 連接 LINE 測試 channel

複製 [.env.example](.env.example) 為 `.env`。MINI App 的 LIFF ID 使用 `VITE_LIFF_ID`，同一 MINI App 的 channel ID 使用 `LINE_LOGIN_CHANNEL_ID`，啟用 openid scope；如需顯示名稱也啟用 profile。Messaging API 的 secret 和 access token 只放在伺服器。部署時 LIFF ID 同時提供給 Vite 建置與 webhook 程序。測試、審查及正式 channel 各自設定。

1. MINI App endpoint URL 設為 HTTPS 網站根路徑。Messaging API webhook URL 設為同一網站的 `/api/line/webhook`，在 Console 執行 Verify 並啟用 webhook 與重送。
2. 以 `pnpm dev:line` 啟動網站，再執行 `pnpm line:worker`。兩個程序連到同一 Firebase 專案。Firestore 交易保存指令、限時回覆與出站投遞，worker 以獨立執行緒處理。回覆在接收 55 秒後過期，背景命令可在期限後完成。設定 Bot access token 後才可發送訊息。群組測試須允許官方帳號加入群組。
3. 生成選用聊天入口的功能後，以契約內的文字或 postback 測試。空白專案可先測試 LINE Console Verify。
4. `pnpm line:menu preview` 可離線檢視 Rich Menu JSON。`pnpm line:menu create menu.png` 建立選單並上傳 2500×843 PNG；記錄回傳 ID。圖片上傳失敗可用 `pnpm line:menu upload <richMenuId> menu.png` 續傳。以 `pnpm line:menu activate <richMenuId>` 設為測試帳號預設選單；可用同一指令切回先前 ID。群組可使用聊天指令或轉傳入口。

六格版型可從首頁 **Tools → Rich Menu** 開啟。點任一格即可編輯名稱、圖示、底色與動作。草稿儲存在目前瀏覽器，匯出 PNG 與 LINE JSON 後可使用 `pnpm line:menu create-grid rich-menu.png rich-menu.json` 建立測試選單。六個點擊區域與 2500×1686 圖片共用同一份座標。建立後可用上述 activate 指令啟用。

**正式自動發布**使用 `src/integrations/line/messaging/rich-menu/rich-menu.json` 作為來源。在編輯器按「匯出專案設定」並將檔案存回該路徑，或直接修改 JSON。將變更合併到 `work` 後，Production Rich Menu workflow 會在乾淨的 Chromium 中使用同一個編輯器產生 PNG 與 LINE 定義。GitHub Actions 的 `production` environment 需設定 `LINE_CHANNEL_ACCESS_TOKEN` secret。預設選單的版本指紋相同時略過建立與切換，圖片上傳成功後才啟用。GitHub Actions 保留當次產物，發布日誌記錄前一個選單 ID，可用 `pnpm line:menu activate <previousId>` 回復。本機可執行 `pnpm test:rich-menu` 離線驗證匯出與發布流程。正式 CI 取得同一版本的匯出產物後，才執行 `pnpm line:menu:publish`。

## 本機驗收

使用 `pnpm exec playwright install chromium` 安裝瀏覽器，或將 `CHROMIUM_PATH` 指向現有 Chromium，再執行 `pnpm verify:full`。此流程執行架構與契約檢查、Node 測試、SPA shell 與伺服器建置、TypeScript 檢查、瀏覽器測試與 Firebase Emulator 驗收。瀏覽器經過正式的路由與 Server Function，只有 LIFF 與 LINE 的驗證服務使用替身。範例 Command 在暫存專案中生成與驗證。

## SPA 預覽與部署

執行 `pnpm build` 後，以 `pnpm preview` 在本機預覽正式產物。SPA 模式於建置時產生 `dist/client/_shell.html`；頁面與 loader 在瀏覽器執行，LINE webhook、身分驗證與 Server Functions 由後端執行。

部署時將 `dist/client/` 作為靜態資產目錄，並將 `dist/server/server.js` 的 fetch handler 接到伺服器 runtime。

### 反向代理規則

- **MUST** 將 `/api/*` 與 `/_serverFn/*` 的所有 HTTP 方法交給後端，原樣傳遞標頭、本文與狀態碼。
- **MUST** 直接提供存在的靜態檔案。遺失的 JS、CSS 或圖片回傳 404。
- **MUST** 對頁面 HTML 導覽在主機內部回傳 `/_shell.html`。保留網址與 query string，讓 Router 和 LIFF 收到原始深層連結。

全量驗收會用隔離專案的正式建置測試直接開啟、重新整理、Router Cache、RPC 與 webhook 分流。[TanStack Start SPA 模式](https://tanstack.com/start/latest/docs/framework/react/guide/spa-mode)

## 第一次修改頁面

本機 LINE 模擬環境使用自訂連接埠時，`LINE_MOCK_APP_ORIGIN` 可指定實際的 loopback origin，讓背景初始化與瀏覽器登入共用相同來源。瀏覽器驗收會依各自的測試伺服器填入。

保持開發伺服器運作，開啟 [首頁](src/routes/_workspace/index.tsx)，修改首頁的 `<h1>` 文字並儲存。瀏覽器應透過熱更新顯示新標題。全站文件結構與共用版面在 [根路由](src/routes/__root.tsx)。

新增頁面時，在 `src/routes/` 建立檔案路由。例如 `about.tsx` 可使用以下內容，儲存後在開發伺服器開啟 `/about`。

```tsx
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/about')({
  component: () => <main><h1>關於本專案</h1></main>,
})
```

TanStack 在開發或建置時產生 `src/routeTree.gen.ts`。若新路由出現路徑型別錯誤，先執行 `pnpm build` 更新路由樹，再執行 `pnpm typecheck`；提交新增路由時一併檢查產生的變更。

## 開發與生成

- 日常檢查執行 `pnpm verify`，完整驗收執行 `pnpm verify:full`。個別工具、輸入、產物與 CI 組合方式見[開發指令表](docs/architecture/commands.md)。
- 選用 TanStack 能力時查閱[能力矩陣](docs/architecture/tanstack.md)。套件與鎖定版本見 [package.json](package.json) 與 [pnpm-lock.yaml](pnpm-lock.yaml)。
- 建立限界上下文用 `pnpm context:new <context>`，擴充單一構件先用 `pnpm component:new --list` 查詢類型。[構件目錄](docs/architecture/component-matrix.md)
- 新增操作先確認所有者與成功條件，再依決策契約生成；調整已登記的契約後執行 `pnpm feature:sync <context.operation>`。[實作與審查流程](docs/architecture/context-rules.md) · [生成指引](docs/architecture/feature-generation.md)

## 寫測試與推送

功能測試使用 Node.js 內建的 `node:test` 與 `node:assert/strict`，放在所屬上下文的 `tests/` 或專案根目錄的 `tests/`。驗證入口會收集 `src/` 與 `tests/` 下的 `.test.ts`、`.test.mjs`、`.test.js`。開發中可用 `node --test <測試檔路徑>` 單跑一檔；將已實作操作的測試連回 Feature Contract。需要參考跨上下文測試時，可閱讀[契約演進測試](tests/architecture/lifecycle.test.mjs)。

### 提交與驗收規則

- **MUST** 依[根指引](AGENTS.md)核對工作樹與適用規則，依[提交與推送](docs/architecture/commands.md#提交與推送)執行全量驗證、單一根提交及遠端更新。
- **MUST** 在 Feature Contract 記錄適用的自動測試及 LINE Console／真機驗證結果。

## 專案圖譜與原始碼快照

執行 `pnpm context:check` 檢查工作樹與索引是否一致；需要重建時執行 `pnpm context:refresh`。圖譜查詢、Repomix 快照、AST 與原生 LSP 的使用方式見[共用上下文](docs/architecture/shared-context.md)。

## 發布探測與回滾

### 發布規則

- **MUST** 部署前核對 Firebase 專案、規則與索引，記錄版本、client/server 產物及目標資料的復原點。Secrets 使用伺服器設定。先在隔離環境驗收並保留上一版產物。

- **MUST** 對公開 origin 發出無憑證的 `POST /api/account/read-account`，要求 HTTP 401。以測試帳戶使用 LINE 登入、確認 Firebase Session Cookie，並重新讀取已知私人資源。登出後重試並確認拒絕。
- **MUST** 開啟工作區深層連結、重新整理並查核靜態資產。部署平台記錄時間、部署版本、路由樣式、狀態碼與耗時。依 5xx 或私人資源重讀失敗追查同版本日誌。
- **MUST NOT** 將 Cookie、Token、請求本文或含憑證的 URL 寫入部署日誌。
- **MUST** 探測失敗時停止導流。資料結構與上一版相容時，成對切回先前 client/server 再重跑探測。涉及不相容資料變更時，暫停寫入與 worker，先將快照還原到隔離庫，核對完整性與快照後寫入的補回範圍；確認資料保留後切換，再恢復流量。記錄版本、備份時間與實際復原結果。

## Firebase CLI 登入

執行 `pnpm firebase:connect` 可登入 Firebase、選取本庫預設專案 `app-line-mini`，並列出已註冊的 App 以確認遠端存取。專案對應由 `.firebaserc` 管理。

在 Bash 開發環境執行 `pnpm firebase:login`。首次執行會在缺少 CLI 時透過 npm 全域安裝，顯示授權網址與工作階段 ID。用瀏覽器核對 ID 並授權，再回到終端機輸入授權碼，腳本會顯示登入帳號。重跑時會沿用已登入帳號。

若需要先在手機開啟網址，可執行 `pnpm firebase:login start`，授權後以同一個系統使用者執行 `pnpm firebase:login finish`，於提示時輸入授權碼。

## 本地 Firebase 開發

開發時可在 `http://127.0.0.1:4000` 檢視資料。`pnpm firebase:seed` 建立測試身分並更新顯示名稱。正常停止時，模擬器將資料匯出到 `.data/firebase/workspace`，下次開發時載入。

停止開發服務後，執行 `pnpm test:firebase`，以全新模擬器驗證身分、規則與瀏覽器流程。[指令表](docs/architecture/commands.md)
