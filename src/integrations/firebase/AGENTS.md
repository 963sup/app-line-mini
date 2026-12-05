# Firebase 整合

## 所有權與接線

- **MUST** 優先使用 Firebase Client SDK。需要伺服器特權時才使用 Admin SDK，並在用例驗證操作者與權限。
- **MUST NOT** 在瀏覽器載入 Admin SDK 或暴露服務帳戶憑證。
- **MUST** 在本目錄集中 SDK 初始化、App Check、Security Rules 與索引。CLI 讀根目錄的[專案別名](../../../.firebaserc)和[部署設定](../../../firebase.json)。
- **MUST** 以 Firebase UID 識別操作者。各 Context 擁有其 Firestore 文件契約、查詢、索引需求與領域 Adapter，並依來源資源授權。

Auth 驗證身分，App Check 驗證呼叫來源，Rules 執行客戶端資料授權。[服務拓撲](README.md)

## 本地資料與模擬器

- **MUST** 本地 Firebase 身分、文件及物件使用 `demo-line-mini-app` 的 Auth、Firestore、Storage 模擬器。SDK 在讀寫前連到 loopback，連線失敗時回報錯誤。[本地設定](firebase.local.json) · [SDK 接線](client/emulator-client.ts)
- **MUST** 模擬器與部署共用 [Firestore Rules](firestore/firestore.rules)。變更查詢、文件或權限時，以 `pnpm test:firebase` 驗證合法讀寫及匿名、越權拒絕。
- **MUST** 從正式工作區以新帳戶寫入 Firestore，用 TanStack DB Live Query 驗收跨分頁更新、失敗回復與帳戶隔離。

## 存取與一致性

- **MUST** Firestore 與 Storage 客戶端存取預設拒絕。開放路徑前以規則測試驗證合法存取、越權及撤權。
- **MUST** 在正式網域驗證 reCAPTCHA Enterprise 權杖交換後，逐服務啟用強制驗證並回讀 enforcement mode。
- **MUST NOT** 在正式環境使用 App Check debug token，或把權杖寫入日誌。
- **MUST** 以 Firestore 交易保護相依寫入。同步 Adapter 處理 Snapshot 重連、拒絕與取消。[TanStack 使用規則](../../../docs/architecture/tanstack.md#使用規則)
