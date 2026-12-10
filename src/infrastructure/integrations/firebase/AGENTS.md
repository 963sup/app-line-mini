# firebase

- **Responsibility**　適配 Firebase 技術介面。
- **Ownership**　Admin、Web SDK、Emulator 與部署規則。
- **Boundary**　集中 SDK 與 Rules 接線，業務文件及授權政策依資料所有者契約。
- **Dependencies**　依賴環境與 Firebase SDK。
- **Public API**　依 admin、client、server 公開相應入口。
- **Placement**　SDK 初始化、Auth、Storage、Firestore 及 Security Rules。
- **Naming**　按 runtime 與服務命名。
- **Runtime**　Admin 與特權 HTTP 在伺服器，Web SDK 在瀏覽器生命週期初始化。
- **Verification**　依變更選隔離 Emulator、Rules、授權及正式入口案例；涉及 Firebase 身分交換與瀏覽器專項用 pnpm verify:firebase。

完整檔案樹、執行環境、消費者與新增檔案歸屬以 [README](README.md) 為準。調整檔案時同步維護。

## 所有權與接線

- **MUST** 依任務選用 Firebase Auth、Firestore 或 Security Rules 官方技能。CLI 使用專案鎖定版本，MCP 依[工具鏈與權限](../../../../AGENTS.md#官方-agent-工具)操作。

- **MUST** 在本目錄集中 SDK 初始化、App Check、Security Rules 與索引。CLI 讀根目錄的[專案別名](../../../../.firebaserc)和[部署設定](../../../../firebase.json)。
- **MUST** 在本目錄維護 Admin Auth 與 Firebase App 的 SDK 接線，以及 Storage JSON API 的伺服器接線。Context 保留身分業務映射、物件所有權與資料存取決策。
- **MUST** 將 Firestore 文件契約、查詢及索引需求交由資料所有者定義。
- **MUST** 由資料所有者的 Adapter 將 Firebase 文件與 Snapshot 轉成用例需要的表示。Domain 與 Application 契約不得依賴 Firebase SDK 型別。SDK 例外依根層錯誤規則傳遞，僅在具體協定或安全邊界作必要處理。
- **SHOULD** 由 Firebase Client SDK 處理以客戶端規則授權的操作。

Auth 驗證身分，App Check 驗證呼叫來源，Rules 執行客戶端資料授權。[服務拓撲](README.md)

## 本地資料與模擬器

- **MUST** 本地 Firebase 身分、文件及物件使用 `demo-app-line-mini` 的 Auth、Firestore、Storage 模擬器。SDK 在讀寫前連到 loopback，連線失敗時回報錯誤。[本地設定](../../../../firebase.json) · [SDK 接線](client/emulator.browser.ts)
- **MUST** 模擬器與部署共用 [Firestore Rules](deployment/firestore/firestore.rules)。變更查詢、文件或權限時，以受影響 Rules／Emulator 案例驗證合法讀寫及匿名、越權拒絕；涉及身分交換或跨服務瀏覽器流程時用 `pnpm verify:firebase`。
- **MUST** 改動 Snapshot／DB Live Query、帳戶或工作區資料路徑時，從正式工作區入口連到 Emulator，以新測試帳戶驗收跨分頁更新、失敗回復與帳戶隔離。

- **MUST** 真機開發使用獨立 Firebase 開發專案。瀏覽器 SDK、伺服器 SDK 及 Worker 使用相同開發專案，ADC 僅授權開發環境。[真機開發環境](../line/AGENTS.md#開發環境)

## 存取與一致性

- **MUST** Firestore 與 Storage 客戶端存取預設拒絕。開放路徑前以規則測試驗證合法存取、越權及撤權。
- **MUST** 在正式網域驗證 reCAPTCHA Enterprise 權杖交換後，逐服務啟用強制驗證並回讀 enforcement mode。
- **MUST** 以 Firestore 交易保護相依寫入。同步 Adapter 處理 Snapshot 重連、拒絕與取消。[TanStack 使用規則](../../../app/README.md)
- **MUST** 跨域相依寫入使用同一原生交易。協作所需的交易範圍在當次回呼完成即失效，實際文件與 SDK 操作由資料所有者的伺服器實作負責。
- **MUST** Firestore 交易回呼必須可重跑。需要在提交後執行的外部投遞，於同一交易寫入待送紀錄，再由獨立處理器執行。驗收交易回滾、重送及並行時的結果。
- **MUST NOT** 在正式環境使用 App Check debug token。
