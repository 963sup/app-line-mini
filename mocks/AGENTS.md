# 模擬環境與測試資料

- **Responsibility**　建立可重建的本機資料與平台模擬。
- **Ownership**　Firebase 種子、LINE HTTP 模擬器、LIFF Mock 與 fixtures。
- **Boundary**　本機模擬明確限制服務目標，授權與協定驗收走正式入口。
- **Dependencies**　官方 Mock、Emulator 及來源契約。
- **Public API**　`pnpm dev:seed`、`pnpm dev:simulator` 與測試 fixture 入口。
- **Placement**　按 Firebase、LINE 及共用 fixture 分組。
- **Naming**　以模擬的服務、事件或資料情境命名。
- **Runtime**　本機 Node 或 LIFF 瀏覽器 Mock。
- **Verification**　依[LINE 本機流程](../docs/development/line.md#本機開發)驗證登入、Webhook 及模擬拒絕。

- **MUST** 模擬平台的請求與回應遵守測試涵蓋的正式協定，包括成功、拒絕及適用的重送。
- **MUST** LINE Login v2.1 與 Messaging API 直接呼叫本機 HTTP 模擬器。Webhook fixture 須通過正式原始本文驗簽。
- **MUST NOT** 從模擬入口回退到正式服務。
- **MUST** 寫入 Firebase 種子資料前，確認 Auth、Firestore 與 Storage 均指向本機 Emulator。[環境檢查](firebase/require-emulators.ts)
- **MUST NOT** 在 fixture 納入真實使用者資料、可用的存取權杖或正式服務憑證。
- **SHOULD** 讓測試從 fixture 取得可重建的初始狀態。

- **MUST** 模擬協定、資料或環境接線變更時查 [README](README.md) 的相關章節。
