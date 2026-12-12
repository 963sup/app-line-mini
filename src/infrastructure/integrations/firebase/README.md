# Firebase 整合

## 檔案與執行環境

```text
src/infrastructure/integrations/firebase/
├── admin/
│   ├── auth/
│   │   ├── identity.server.ts
│   │   └── session-http.server.ts
│   ├── firestore/
│   │   ├── firestore.server.ts
│   │   ├── query-documents.server.ts
│   │   ├── transaction-scope.server.ts
│   │   └── unit-of-work.server.ts
│   └── app.server.ts
├── client/
│   ├── auth/
│   │   └── auth.browser.ts
│   ├── firestore/
│   │   ├── collection.browser.ts
│   │   ├── firestore.browser.ts
│   │   ├── snapshot-authority.ts
│   │   └── use-observed-collection.browser.ts
│   ├── app.browser.ts
│   └── emulator.browser.ts
├── deployment/
│   ├── firestore/
│   │   ├── firestore.indexes.json
│   │   └── firestore.rules
│   └── storage/
│       └── storage.rules
├── emulators/
│   ├── address.ts
│   └── run.sh
├── server/
│   ├── storage/
│   │   └── objects.server.ts
│   ├── environment.server.ts
│   └── workload-identity.server.ts
├── AGENTS.md
└── README.md
```

| 目錄                                 | SDK、使用者與信任邊界                                                                                                                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `client/`                            | 瀏覽器使用 Firebase Web SDK。設定 site key 的瀏覽器在 App Check 註冊成功後共用 App。IAM 使用 Auth 登入與登出，資料所有者的 Adapter 建立 Firestore 查詢並解碼文件。公開 Web 設定可進入瀏覽器，服務帳戶憑證只在伺服器使用。 |
| `client/firestore/`                  | 將伺服器確認的 Snapshot 寫入 TanStack DB Collection。快取或包含本機待提交寫入的快照清除當前檢視；下一份權威快照重建資料。訂閱取消時停止寫入。呼叫者決定查詢、集合鍵與身分範圍。                                           |
| `admin/`                             | Node 伺服器依專案共用 Admin App。Auth 驗證撤銷狀態、管理帳戶與簽發 token；Firestore 提供資料庫與回呼期間有效的交易範圍。Admin 具 IAM 特權，Context 用例負責操作者及資源授權。                                             |
| `server/workload-identity.server.ts` | Vercel OIDC 透過 Google STS 與服務帳戶 impersonation 取得短效憑證。Admin App 持有對應的 GoogleAuth 與 Firestore 用戶端，依 App 隔離。                                                                                     |
| `server/storage/`                    | Repository 檔案 Adapter 經 Cloud Storage JSON API 讀寫物件，以 Admin App 憑證取得短效 access token。上傳以 generation 前置條件防止覆寫。模擬器使用獨立 bucket 與 loopback。                                               |
| `deployment/`                        | Firebase CLI 讀取根目錄的 `firebase.json`，引用 Firestore Rules、複合索引與 Storage Rules。業務集合與索引需求由來源 Context 維護。                                                                                        |
| `emulators/`                         | 純位址驗證可由 Vite、SDK 與測試共用。Shell 指令啟動隔離的 demo 專案；Web SDK 專用的模擬器初始化放在 `client/emulator.browser.ts`。                                                                                        |

[Session HTTP Adapter](admin/auth/session-http.server.ts) 驗證 Firebase ID Token、建立或清除 Cookie，並在讀取工作階段時經注入的查詢確認帳戶仍存在。

### 專案與憑證選擇

| 執行環境          | App、憑證與端點                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Firebase Emulator | Web 使用具名 `demo-app-line-mini` App。Admin 在取得 SDK 前要求 Auth、Firestore、Storage 同時指定有效 loopback；Storage REST 使用同一設定及 `demo-app-line-mini.appspot.com`。        |
| 真機開發          | `line-development` 的 Web SDK 使用 `VITE_FIREBASE_*` 設定。伺服器使用開發專案的 `FIREBASE_PROJECT_ID` 與 ADC；自訂或舊式 Bucket 以 `FIREBASE_STORAGE_BUCKET` 指定。                  |
| 正式 Web 與伺服器 | Web 使用登記的正式 App，正式網域啟動 reCAPTCHA Enterprise。Vercel 伺服器使用 OIDC 聯合身分，Production 拒絕 Emulator。Storage 預設使用所選專案的 `<projectId>.firebasestorage.app`。 |

### 新增檔案的歸屬

先依執行者選擇 Web SDK、Admin SDK、伺服器協定、CLI 部署或模擬器，再依 Auth、Firestore、Storage 等實際產品放置。跨產品的 App 初始化留在各 SDK 根層。App Check 隨 Web App 初始化註冊；出現獨立消費者時才拆分模組。

依賴由 App 組裝與各 Context Adapter 指向 Integration。Adapter 擁有文件路徑、序列化、查詢與訂閱範圍，用例擁有業務授權。Integration 可使用 Infrastructure 的不透明交易範圍。瀏覽器使用者受到 Rules 約束，Admin 與 Storage REST 使用 Google IAM。App Check 權杖證明呼叫來源；Firebase Auth 提供操作者身分。Start Server Function 與 HTTP 入口仍須驗證身分及目標資源。

| 能力           | 接線                                                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Authentication | LINE 身分從伺服器交換 Firebase Custom Token。Web SDK 登入後由伺服器驗證 ID token 並建立 Session Cookie，伺服器驗證 ID token 或 Cookie。                                                                      |
| Firestore      | 各 Context 維護文件、查詢與交易。Rules 允許有效使用者讀取自己的 Repository，並按工作區身分開放權限異動通知。[Rules 與索引](deployment/firestore/)                                                            |
| Cloud Storage  | Files 原檔由來源庫授權後透過伺服器上下載，Firestore 保存版本中繼資料。正式服務帳戶需要目標 Bucket 的物件讀、寫及清理權限。[物件規則](deployment/storage/storage.rules)                                       |
| App Check      | Web Firebase SDK 初始化時註冊 reCAPTCHA Enterprise，由 SDK 在服務請求取得及更新權杖。正式權杖交換與各服務 enforcement 由發佈驗收確認。                                                                       |
| Emulator Suite | Auth、Firestore 與 Storage 使用本地設定，Firestore 與部署共用 Rules。Emulator 啟動腳本以 `METADATA_SERVER_DETECTION=none` 關閉 SDK 的雲端主機探測，讓 worker 離線啟動。[環境設定](../../../../firebase.json) |

SDK、授權與驗收規則見 `AGENTS.md`。[Firebase Auth](https://firebase.google.com/docs/auth) · [Firestore 查詢](https://firebase.google.com/docs/firestore/query-data/queries) · [交易](https://firebase.google.com/docs/firestore/manage-data/transactions) · [Security Rules](https://firebase.google.com/docs/firestore/security/get-started) · [Emulator Suite](https://firebase.google.com/docs/emulator-suite)

## 跨域原子性

需要原子性的生命週期操作由來源以原生 `runTransaction` 開啟交易。合作方從當次回呼的交易範圍取得自身所需的 SDK 操作，完成所有相依讀取後才排入寫入。範圍在回呼結束後失效，Firestore 負責提交、回滾與並行重試。Firebase Auth 等外部服務操作在交易提交後執行。[交易範圍](admin/firestore/transaction-scope.server.ts) · [生命週期與回滾測試](../../../../tests/integration/resource-lifecycle.test.ts)

刪除個人帳戶在 Firestore 原子保存清理工作並立即撤銷資料存取。既有受 `CRON_SECRET` 保護的重送排程認領可用工作，執行 Firebase Auth 刪除並以認領版本確認。排程中斷後可重新認領，Auth 已無該 UID 時直接完成，後續註冊使用新 UID。[清理與排程](../../../bootstrap/events/repository-event-bus.server.ts)

## 正式用例的資料路徑

以下業務資料存於 Firestore。表中「伺服器」指用例驗證 Firebase 身分與資源權限後存取資料。最後一欄連到測試案例；放行須有該版本的執行結果。

| 正式用例                | 授權位置                                         | 畫面如何取得更新                                          | 驗收案例或缺口                                                                                                           |
| ----------------------- | ------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| LINE 註冊與登入         | 伺服器驗證 LINE 身分，Firebase Auth 核發登入憑證 | Web SDK 登入後由伺服器驗證 ID token 並建立 Session Cookie | [併發註冊與 Session](../../../../tests/firebase/line-identity.spec.ts)；真機須另驗                                       |
| Account 目錄與 IAM 撤權 | 伺服器查成員資格；Rules 保護權限異動通知         | 通知觸發 Query 重查帳戶與團隊                             | [撤權後清除畫面、拒絕舊操作](../../../../tests/firebase/projects.spec.ts)                                                |
| 個人 Repository 清單    | Rules 限本人讀取；寫入由伺服器授權               | Snapshot → TanStack DB → Live Query                       | [建立、改名、刪除與帳戶隔離](../../../../tests/firebase/projects.spec.ts)                                                |
| 組織 Repository 清單    | 伺服器查組織及資源權限                           | Query 讀取組織清單                                        | [組織操作](../../../../tests/browser/repositories.spec.ts) · [來源撤權](../../../../tests/e2e/repository-access.spec.ts) |
| Project 側欄與收錄      | 伺服器查 Project 權限；收錄另查來源 Issue        | 側欄用 Query，寫入後重查                                  | [工作區重讀](../../../../tests/firebase/projects.spec.ts) · [跨庫收錄](../../../../tests/e2e/repository-issues.spec.ts)  |
| Contract 基準與證據     | 伺服器驗證 Repository 權限與版本                 | Query，寫入後重查                                         | [基準與檔案版本](../../../../tests/browser/repositories.spec.ts)                                                         |
| Explore 搜尋            | 伺服器依可見範圍篩選                             | 依搜尋詞與工作區執行 Query                                | [公開與撤回](../../../../tests/browser/repositories.spec.ts)                                                             |
| Notification 收件匣     | 伺服器查收件人與來源權限                         | Query，狀態更新後重查                                     | [已讀持久化與來源導覽](../../../../tests/browser/workspace-navigation.spec.ts)                                           |

### 放行規則

- **MUST** 新能力先確認用例與所有者。從正式入口記錄環境、版本、結果及缺口。[Firebase 驗收指南](../../../../docs/development/firebase.md)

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

開發時可在 `http://127.0.0.1:4000` 檢視資料。`pnpm dev:seed` 在本機 Emulator 建立測試身分並更新顯示名稱。需要保留工作資料時，依 [LINE 本機開發](../../../../docs/development/line.md#本機開發) 選用匯入及離開時匯出參數。

停止開發服務後，執行 `pnpm verify:firebase`，以全新模擬器驗證身分、規則與瀏覽器流程。[指令表](../../../../package.json)

[Firestore UnitOfWork](admin/firestore/unit-of-work.server.ts) 以 SDK 原生 Transaction 實現 Core 契約；每次嘗試新建作用域、回呼退出即失效，保留 SDK 的提交、回滾、隔離、有限重試及錯誤語意。既有作用域接線使用同一 registry。Firestore 交易依提交時點提供 Serializable Isolation；需以實際負載量測同文件 contention，不以 Emulator 宣稱正式吞吐量。[官方交易隔離](https://firebase.google.com/docs/firestore/transaction-data-contention) · [索引最佳做法](https://firebase.google.com/docs/firestore/best-practices)

同一 [Firestore executor](admin/firestore/unit-of-work.server.ts) 保留 SDK 原生 write transaction（預設有限重試）與 read-only snapshot（不允許寫入）的差異。readFirestoreSnapshot 用於純來源查詢及派送前資格重讀；它不是長期授權快取，也不取代命令提交內的資格查核。Knowledge 的 Application 已持有 UnitOfWork，Repository Issue 編號定位與 LINE Delivery 資格查詢已使用唯讀入口。原生交易基線記錄其餘待遷移 Bootstrap 呼叫。 [實際 Emulator 驗收](../../../../tests/integration/firebase-transaction-boundary.test.ts)

[Storage JSON API](server/storage/objects.server.ts) 沿用原生 ifGenerationMatch=0 及不可變修訂路徑，HTTP 單次媒體操作使用 60 秒期限；下載繼承 HTTP 呼叫者取消，成功下載串流交消費者，其他不需要的本文取消。上傳逾時不代表未建立物件；不隱式重送或刪除可能已被提交引用的物件。既有來源發布及補償契約不變。[Cloud Storage 前置條件](https://cloud.google.com/storage/docs/request-preconditions) · [Storage 驗收](../../../../tests/integration/firebase-storage-boundary.test.ts)

[Server Environment](server/environment.server.ts) 是 Admin App、Firestore、Auth、Storage 與聯合身分的共同伺服器目標解析。完整 loopback 模擬環境、一般雲端 ambient credentials、Vercel 聯合身分為互斥模式；模擬器缺項、無效位址或部署環境使用模擬器立即拒絕。原生 App 維持相同配置生命週期，設定改變需重啟；聯合身分 App 不得回退成 ambient credential。Google Auth 仍負責權杖取得／更新，拒絕已過期或缺少權杖的結果。Web SDK 的 Auth 與 Firestore emulator 依實際 SDK 實例接線，未增加 SDK cache 框架。[Provider 契約](../../../../tests/contract/provider-boundaries.test.ts)

[Snapshot Authority](client/firestore/snapshot-authority.ts) 共用原生 metadata 判定：快取及待提交的本機寫入不代表來源確認。[實際 Web SDK Emulator 驗收](../../../../tests/integration/firebase-client-snapshot-boundary.test.ts) 覆蓋斷線、待提交寫入、Rules 拒絕、重新連線及觀察者清理；正式環境 App Check enforcement、Google WIF 與真機延遲仍需獨立驗收。

[runFirestoreTransaction](admin/firestore/unit-of-work.server.ts) 是既有寫入 UnitOfWork 與唯讀 snapshot 的同一原生執行器；Persistence 需要原生 Transaction 操作時由其注入 transaction 與同一根 Scope。保留 SDK 的 readTime／readOnly／maxAttempts 選項，不額外重試。每次 SDK attempt 安裝及移除 canonical scope；同筆交易的來源協作直接加入，資料庫不一致拒絕。原有短生命週期 binding 僅供尚未遷移的原生開啟呼叫使用，不另開交易。[Scope／重試／歷史快照驗收](../../../../tests/integration/firebase-transaction-boundary.test.ts)。
