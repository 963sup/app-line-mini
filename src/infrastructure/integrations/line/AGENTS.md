# line

- **Responsibility**　適配 LINE 平台。
- **Ownership**　LIFF、Messaging API、Login 及 Rich Menu。
- **Boundary**　平台協定及投遞在 LINE，群組綁定在 Interaction、派送資格在 Notification，身分及授權依 Account／IAM 契約。
- **Dependencies**　依賴環境或具名 HTTP 技術介面。
- **Public API**　依平台產品提供具名 API。
- **Placement**　平台簽章、token、事件與傳輸。
- **Naming**　採 LINE 平台名稱。
- **Runtime**　特權 SDK 與 LIFF 分離。
- **Invariants**　驗簽先於事件解析，瀏覽器與特權 SDK 分離。具體約束見下文。
- **Verification**　依[LINE 指南](../../../../docs/development/line.md)驗證 Webhook、模擬服務及真機接線，選單用 `pnpm verify:rich-menu`。

- **MUST** 依[目標架構與擴充契約](README.md)分派 Login、Authentication、LIFF、MINI App 與 Messaging 責任。瀏覽器模組只能以型別引用 Bot SDK，伺服器操作留在具名 server 模組。

- **MUST** 依 LINE 平台總覽（見[架構圖面索引](../../../../docs/architecture/README.md)）審查 Messaging API 與 MINI App 的 Channel、互動入口、憑證及共用用例接線。
- **MUST** 依 LINE Messaging API 架構圖（見[架構圖面索引](../../../../docs/architecture/README.md)）審查 Webhook 驗簽、去重、持久收件、即時回覆及出站派送。
- **MUST** 依 LINE MINI App 架構圖（見[架構圖面索引](../../../../docs/architecture/README.md)）審查 LIFF 初始化、伺服器身分驗證、應用程式請求及適用的服務通知 Session。
- **MUST** LINE 根目錄的程式入口只有 `index.ts`，公開瀏覽器及伺服器可共用的能力。伺服器操作與設定由各能力目錄提供。
- **MUST** 瀏覽器可達的 LINE 模組僅在 Rich Menu 的 `messaging/rich-menu/grid.ts` 引用 Bot SDK 型別。伺服器 Bot SDK 的執行期依賴由 AST 與正式 Client Build 檢查。
- **MUST** 在 LINE 整合維護 Messaging API、LINE Login 與 MINI App 的 SDK 和協定。群組綁定資格、通知條件與資源授權由來源 Context 決定。跨平台身分映射與用例接線由對應 Adapter 及 Composition 負責。
- **MUST** LINE 公開 Channel 與 LIFF 入口從 [environments/line.ts](../../../environments/line.ts) 讀取。公開入口提示只用於 LIFF 初始化，伺服器依 LINE 驗證的 audience 確認憑證。
- **MUST** LINE Login、Messaging API 與 MINI App 的設定各自維護。Channel Token SDK 工廠可共用，憑證由所屬 Channel 提供。MINI App 通知 Session 與 Messaging 收件及出站工作分別接線。
- **MUST** Webhook 以原始請求本文驗簽後才解析事件。需要可靠處理的事件在回覆 HTTP 成功前完成持久收件或持久記錄處理結果，並依目的地與 LINE 事件 ID 去重。批次中的回覆失敗須可診斷，其他事件仍可處理。
- **MUST** 分別記錄業務事件處理、即時回覆與主動推播的結果。支援重送的推播沿用同一 retry key 與請求內容，區分 LINE API 已接受、明確拒絕與結果未確認。由呼叫端提供業務資格檢查。
- **MUST** MINI App 從 LINE 連結進入時，保留原始目的地並完成所需的 LIFF 初始化。身分由伺服器驗證 LINE ID Token 後交由 IAM 建立工作階段，App 路由再接續目標頁面。跨 Messaging API 與 MINI App 以 LINE user ID 對應使用者時，驗收兩個 Channel 位於同一 Provider。
- **MUST** Firestore 是會員註冊狀態的唯一來源。Messaging API 與 MINI App 需要判斷使用者是否已註冊時，由後端透過 Account 的公開契約查核。不得以 LINE 個人 Rich Menu 綁定記錄、推斷或同步註冊狀態。
- **MUST** 變更 Rich Menu 管理、渲染或發布時，遵守[選單發布規則](messaging/rich-menu/AGENTS.md)的順序、重送與清理條件。

平台產品與協定見 [LINE 整合架構](README.md)。Rich Menu 的程式歸屬與現行入口依[子層規則](messaging/rich-menu/AGENTS.md)，編輯器位於 App Features。

## 開發環境

- **MUST** 本地日常開發使用官方 LIFF Mock、LINE HTTP 模擬器、Webhook Event Fixtures 與 Firebase Emulator。模擬器使用本機 loopback origin，正式 SDK 維持官方網址。真機開發使用獨立 LINE 測試頻道、Firebase 開發專案及固定 HTTPS Tunnel。公開的 Webhook 仍走正式驗簽路徑。[本地與真機入口](../../../../docs/development/line.md#本機開發)

真機開發依 [.env.example](../../../../.env.example) 建立 `.env.line-development`，使用同一 Provider 的 LINE 測試頻道與獨立 Firebase 開發專案。具名 HTTPS Tunnel 讀取 `.data/cloudflared.yml`，轉發至本機 `LINE_WORKSPACE_PORT`（預設 5173）。以存取控制保護網頁和 HMR，只開放需要接收 LINE 事件的 `/api/line/webhook`，由端點驗證原始本文簽章。依 [真機開發步驟](../../../../docs/development/line.md#真機開發) 分別啟動服務後，用 Console Webhook Verify 與測試手機確認接線。

- **MUST** 平台接收與訊息收集分開判定。具備訊息型別、編輯或收回事件並不構成儲存授權；交互內容遵循[群組訊息治理契約](../../../../docs/design/line-group-message-policy.md)。
