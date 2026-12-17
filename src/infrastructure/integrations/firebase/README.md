# Firebase 整合

[現行架構 · 外部 SDK 套件](../../../../docs/development/architecture.md#外部-sdk-套件)

## 檔案與執行環境

integrations / firebase / client / auth / firestore / app.browser.ts / emulator.browser.ts / deployment / emulators / firebase-admin / auth / firestore / storage / app.server.ts / environment.server.ts / workload-identity.server.ts。

| 目錄                                         | SDK、使用者與信任邊界                                                                                                                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `client/`                                    | 瀏覽器使用 Firebase Web SDK。設定 site key 的瀏覽器在 App Check 註冊成功後共用 App。IAM 使用 Auth 登入與登出，資料所有者的 Adapter 建立 Firestore 查詢並解碼文件。公開 Web 設定可進入瀏覽器，服務帳戶憑證只在伺服器使用。 |
| `client/firestore/`                          | 集合訂閱將伺服器確認的快照寫入 TanStack DB Collection，快取或待提交快照會清空檢視。[文件監聽](client/firestore/change-signal.browser.ts)忽略這兩類快照，只在首次確認或 `changedAt` 改變時通知呼叫者。                     |
| `firebase-admin/`                            | Node 伺服器依專案共用 Admin App。Auth 驗證撤銷狀態、管理帳戶與簽發 token；Firestore 提供資料庫與回呼期間有效的交易範圍。Admin 具 IAM 特權，Context 用例負責操作者及資源授權。                                             |
| `firebase-admin/workload-identity.server.ts` | Vercel OIDC 透過 Google STS 與服務帳戶 impersonation 取得短效憑證。Admin App 持有對應的 GoogleAuth 與 Firestore 用戶端，依 App 隔離。                                                                                     |
| `firebase-admin/storage/`                    | Repository 檔案 Adapter 經 Cloud Storage JSON API 讀寫物件，以 Admin App 憑證取得短效 access token。上傳以 generation 前置條件防止覆寫。模擬器使用獨立 bucket 與 loopback。                                               |
| `deployment/`                                | Firebase CLI 讀取根目錄的 `firebase.json`，引用 Firestore Rules、複合索引與 Storage Rules。業務集合與索引需求由來源 Context 維護。                                                                                        |
| `emulators/`                                 | 純位址驗證可由 Vite、SDK 與測試共用。Shell 指令啟動隔離的 demo 專案；Web SDK 專用的模擬器初始化放在 `client/emulator.browser.ts`。                                                                                        |

[Session HTTP Adapter](../firebase-admin/auth/session-http.server.ts) 驗證 Firebase ID Token、建立或清除 Cookie，並在讀取工作階段時經注入的查詢確認帳戶仍存在。

### 專案與憑證選擇

| 執行環境          | App、憑證與端點                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Firebase Emulator | Web 使用具名 `demo-app-line-mini` App。Admin 在取得 SDK 前要求 Auth、Firestore、Storage 同時指定有效 loopback；Storage REST 使用同一設定及 `demo-app-line-mini.appspot.com`。        |
| 真機開發          | `line-development` 的 Web SDK 使用 `VITE_FIREBASE_*` 設定。伺服器使用開發專案的 `FIREBASE_PROJECT_ID` 與 ADC；自訂或舊式 Bucket 以 `FIREBASE_STORAGE_BUCKET` 指定。                  |
| 正式 Web 與伺服器 | Web 使用登記的正式 App，正式網域啟動 reCAPTCHA Enterprise。Vercel 伺服器使用 OIDC 聯合身分，Production 拒絕 Emulator。Storage 預設使用所選專案的 `<projectId>.firebasestorage.app`。 |

### 新增檔案的歸屬

依信任邊界分為 Firebase Web SDK、CLI 部署與 Emulator，以及 [Firebase Admin](../firebase-admin/README.md) 的特權 SDK、憑證及 Storage REST。再依 Auth、Firestore、Storage 等實際產品放置。跨產品的 App 初始化留在各 SDK 根層。App Check 隨 Web App 初始化註冊；出現獨立消費者時才拆分模組。

依賴由 App 組裝與各 Context Adapter 指向 Integration。Adapter 擁有文件路徑、序列化、查詢與訂閱範圍，用例擁有業務授權。Integration 可使用 Infrastructure 的不透明交易範圍。瀏覽器使用者受到 Rules 約束，Admin 與 Storage REST 使用 Google IAM。App Check 權杖證明呼叫來源；Firebase Auth 提供操作者身分。Start Server Function 與 HTTP 入口仍須驗證身分及目標資源。

| 能力           | 接線                                                                                                                                                                                                                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication | LINE 身分從伺服器交換 Firebase Custom Token。Web SDK 登入後由伺服器驗證 ID token 並建立 Session Cookie，伺服器驗證 ID token 或 Cookie。                                                                                            |
| Firestore      | 各 Context 維護文件、查詢與交易。[Rules](deployment/firestore/firestore.rules)分別限制本人資料與工作區存取訊號，舊目錄和 Repository 變更文件不再開放。[用戶端協定](../../../../docs/development/operations.md#firebase-用戶端協定) |
| Cloud Storage  | Files 原檔由來源庫授權後透過伺服器上下載，Firestore 保存版本中繼資料。正式服務帳戶需要目標 Bucket 的物件讀、寫及清理權限。[物件規則](deployment/storage/storage.rules)                                                             |
| App Check      | Web Firebase SDK 初始化時註冊 reCAPTCHA Enterprise，由 SDK 在服務請求取得及更新權杖。正式權杖交換與各服務 enforcement 由發佈驗收確認。                                                                                             |
| Emulator Suite | Auth、Firestore 與 Storage 使用本地設定，Firestore 與部署共用 Rules。Emulator 啟動腳本以 `METADATA_SERVER_DETECTION=none` 關閉 SDK 的雲端主機探測，讓 worker 離線啟動。[環境設定](../../../../firebase.json)                       |

Web SDK、部署與 Emulator 規則見 `AGENTS.md`；特權實作見 [Firebase Admin](../firebase-admin/README.md)。[Firebase Auth](https://firebase.google.com/docs/auth) · [Firestore 查詢](https://firebase.google.com/docs/firestore/query-data/queries) · [交易](https://firebase.google.com/docs/firestore/manage-data/transactions) · [Security Rules](https://firebase.google.com/docs/firestore/security/get-started) · [Emulator Suite](https://firebase.google.com/docs/emulator-suite)

## 跨域原子性

- 刪除帳戶用例 → Firestore：刪除個人帳戶時原子撤銷存取並保存清理工作
- 清理排程 → Firestore：認領已提交工作
- Firestore → 清理排程：當次認領版本
- 清理排程 → Firebase Auth：刪除原 UID
- 若：已刪除或 UID 已不存在
  - 清理排程 → Firestore：以認領版本確認完成
- 否則：排程中斷
  - 註（清理排程,Firestore）：工作再次可用時重新認領

來源透過共用執行器開啟交易，所有相依讀取完成後才排入寫入。外部 I/O 等提交成功後執行。[交易範圍](../firebase-admin/firestore/transaction-scope.server.ts) · [生命週期與回滾測試](../../../../tests/integration/resource-lifecycle.test.ts)

[清理與排程](../../../bootstrap/events/repository-event-bus.server.ts) 由 `CRON_SECRET` 保護。刪除後重新註冊使用新 UID。

## 正式用例的資料路徑

以下業務資料存於 Firestore。表中「伺服器」指用例驗證 Firebase 身分與資源權限後存取資料。最後一欄連到測試案例；放行須有該版本的執行結果。

| 正式用例                  | 授權位置                                         | 畫面如何取得更新                                          | 驗收案例或缺口                                                                                                                           |
| ------------------------- | ------------------------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| LINE 註冊與登入           | 伺服器驗證 LINE 身分，Firebase Auth 核發登入憑證 | Web SDK 登入後由伺服器驗證 ID token 並建立 Session Cookie | [併發註冊與 Session](../../../../tests/firebase/line-identity.spec.ts)；真機須另驗                                                       |
| Account 目錄與 IAM 撤權   | 伺服器查成員資格；Rules 保護權限異動通知         | 通知觸發 Query 重查帳戶與團隊                             | [撤權後清除畫面、拒絕舊操作](../../../../tests/firebase/projects.spec.ts)                                                                |
| 個人 Repository 清單      | 伺服器確認登入者及 Owner                         | 具名目錄 Query，提交後重讀                                | [建立與讀回](../../../../tests/browser/repositories.spec.ts)                                                                             |
| 組織 Repository 清單      | 伺服器查組織、團隊及資源權限                     | 依 Owner、團隊與指定庫查詢                                | [來源撤權](../../../../tests/e2e/repository-access.spec.ts)                                                                              |
| Repository 協作與全域清單 | 具名操作逐次驗權，舊變更文件拒絕讀寫             | 本機操作、手動更新、重新進頁、回到前景或重連時重查        | [雙人重讀](../../../../tests/e2e/repository-issues.spec.ts) · [退役規則](../../../../tests/integration/repository-change-signal.test.ts) |
| Project 側欄與收錄        | 伺服器查 Project 權限；收錄另查來源 Issue        | 側欄用 Query，寫入後重查                                  | [工作區重讀](../../../../tests/firebase/projects.spec.ts) · [跨庫收錄](../../../../tests/e2e/repository-issues.spec.ts)                  |
| 帳戶目錄搜尋              | 伺服器依可見範圍篩選                             | 依搜尋詞與工作區執行 Query                                | [公開與撤回](../../../../tests/browser/repositories.spec.ts)                                                                             |
| Repository 收件匣         | 伺服器查收件人與來源權限                         | Query，狀態更新後重查                                     | [已讀持久化與來源導覽](../../../../tests/browser/mini-app-navigation.spec.ts)                                                            |

### 放行規則

- **MUST** 新能力先確認用例與所有者。從正式入口記錄環境、版本、結果及缺口。[Firebase 驗收指南](../../../../docs/development/integrations/firebase.md)

### LINE 身分與首次註冊

#### 身分交換規則

- **MUST** `POST /api/firebase-token` 只接受同源請求的 LINE ID token。驗證 channel、issuer 與期限後，確認個人文件與有效 Firebase 帳戶後簽發 Custom Token。[交換入口](../../../routes/api/firebase-token/route.ts)
- **MUST NOT** 以客戶端傳入的 UID 查找帳戶。

`pnpm verify:firebase` 涵蓋註冊併發、重送、未註冊使用者、Custom Token 登入及 Session 驗證。正式 LINE 裝置與工作區仍需端到端驗收。

### Vercel Production 的服務帳戶

LINE 身分交換與 Session 在受信任的伺服器使用 Firebase Admin SDK。Production 透過 Vercel OIDC 與 Google Workload Identity Federation 取得短效憑證。伺服器讀取 `GCP_WORKLOAD_IDENTITY_PROVIDER`（完整 provider 資源名稱）與 `GCP_SERVICE_ACCOUNT_EMAIL`。Google provider 驗證團隊 issuer、audience、團隊 ID、專案 ID 及 Production subject。

- **MUST** 服務帳戶具備 Firebase Auth 與 Firestore 所需權限，並能以自身身分簽署 Custom Token。設定變更後，以新部署實測 LINE 登入及 Session 重讀。[Vercel 與 Google Cloud 身分聯合](https://vercel.com/docs/oidc/gcp)

## Firebase CLI 登入

先安裝 Java 21+ 並執行 `pnpm install --frozen-lockfile`。本機與 CI 使用同一鎖定版本的 Firebase CLI。 [官方 Agent 工具鏈](../../../../docs/development/README.md#任務路由矩陣)

遠端操作使用 `pnpm exec firebase login --no-localhost` 登入，依終端機提示在瀏覽器授權，再執行 `pnpm exec firebase apps:list --project default` 核對存取。`default` 由本庫的 `.firebaserc` 解析為 `app-line-mini`。本機模擬器使用 demo 專案及獨立設定目錄。

## 本地 Firebase 開發

開發時可在 `http://127.0.0.1:4000` 檢視資料。`pnpm dev:seed` 在本機 Emulator 建立測試身分並更新顯示名稱。需要保留工作資料時，依 [LINE 本機開發](../../../../docs/development/integrations/line/README.md#本機開發) 選用匯入及離開時匯出參數。

停止開發服務後，執行 `pnpm verify:firebase`，以全新模擬器驗證身分、規則與瀏覽器流程。[指令表](../../../../package.json)

Firestore 提供提交時點的可序列化隔離。文件競爭與正式吞吐量須用實際負載驗證。 [Firestore UnitOfWork](../firebase-admin/firestore/unit-of-work.server.ts) · [官方交易隔離](https://firebase.google.com/docs/firestore/transaction-data-contention) · [索引最佳做法](https://firebase.google.com/docs/firestore/best-practices)

Content 知識條目以 UnitOfWork 寫入。Issue 編號定位與 LINE 派送資格以 readFirestoreSnapshot 唯讀重查，不得當作長期授權快取或取代命令內驗權。[架構檢查](../../../../tests/architecture/architecture.ts)禁止繞過共用執行器。

[Storage JSON API](../firebase-admin/storage/objects.server.ts) 沿用原生 ifGenerationMatch=0 及不可變修訂路徑，HTTP 單次媒體操作使用 60 秒期限；下載繼承 HTTP 呼叫者取消，成功下載串流交消費者，其他不需要的本文取消。上傳逾時不代表未建立物件；不隱式重送或刪除可能已被提交引用的物件。既有來源發布及補償契約不變。[Cloud Storage 前置條件](https://cloud.google.com/storage/docs/request-preconditions) · [Storage 驗收](../../../../tests/integration/firebase-storage-boundary.test.ts)

伺服器目標 （本機）→ Auth、Firestore、Storage 須全為有效 loopback；伺服器目標 （一般雲端）→ 環境憑證；伺服器目標 （Vercel）→ 聯合身分，禁止回退；伺服器目標 （混用、缺項或部署時使用模擬器）→ 拒絕；Auth、Firestore、Storage 須全為有效 loopback & 環境憑證 & 聯合身分，禁止回退 → 固定 App 配置，變更須重啟。

Google Auth 取得與更新權杖，缺少或已過期即拒絕。Web 模擬器依 SDK 實例接線。 [Server Environment](../firebase-admin/environment.server.ts) · [Provider 契約](../../../../tests/contract/provider-boundaries.test.ts)

[Snapshot Authority](client/firestore/snapshot-authority.ts) 共用原生 metadata 判定：快取及待提交的本機寫入不代表來源確認。[實際 Web SDK Emulator 驗收](../../../../tests/integration/firebase-client-snapshot-boundary.test.ts) 覆蓋斷線、待提交寫入、Rules 拒絕、重新連線及觀察者清理；正式環境 App Check enforcement、Google WIF 與真機延遲仍需獨立驗收。

[加入既有交易與 Scope 生命週期](../../persistence/README.md#交易技術底座)由共用執行器管理，不另加重試。 [runFirestoreTransaction](../firebase-admin/firestore/unit-of-work.server.ts) · [Scope／重試／歷史快照驗收](../../../../tests/integration/firebase-transaction-boundary.test.ts)
