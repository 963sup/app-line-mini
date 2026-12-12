# Firebase 專項驗收

- **MUST** 專項 Runner 啟動前確認 Auth、Firestore 與 Storage 指向同一隔離 demo 專案，沿用外層測試命令持有的 Emulator 與既有接線。
- **MUST** 從正式 LINE 登入與 Firebase 身分交換入口驗證適用的 UID 對應、工作階段及資源存取；不同入口的相同身分與不同所有者須按來源契約對照。
- **MUST** 驗證 Security Rules 時使用對應的 Client SDK 身分及實際查詢或寫入；Admin SDK 僅可用於適用的前置資料與權威狀態核對，不得作為 Rules 通過證據。
- **MUST** 建立或修改資源後由正式入口重新讀取，驗證持久化與身分隔離，而非只檢查當前頁面狀態。
- **MUST** 依各案例實際 Runner 與選檔設定驗證可發現性；不得將未被本次命令選入的身分或資源案例計為已執行。[測試入口](../README.md)
