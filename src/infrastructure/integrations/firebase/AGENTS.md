# firebase

- **MUST** 由 Auth 驗證身分、App Check 驗證呼叫來源，Client Rules 與 Admin 用例分別授權；Firestore 與 Storage 存取預設拒絕。
- **MUST NOT** 在正式環境使用 App Check debug token。
- **MUST** 本地 SDK 讀寫前接到同一 demo 專案的 loopback Auth、Firestore、Storage，失聯即停止。
- **MUST** Firestore 交易回呼可重跑，相依寫入與待送紀錄原子提交，外部投遞在提交後執行；集合契約、查詢及索引需求由來源所有者決定。[專案接線](README.md)
- **MUST** 前端登入、登出及身分狀態使用 Firebase Auth Client SDK；外部身分驗證、Custom Token 簽發及帳戶特權管理使用後端。
- **SHOULD** 已由來源契約開放且可由 Security Rules 完整授權的查詢、即時訂閱及檔案傳輸直接使用 Client SDK。
- **MUST** 業務命令、狀態轉換、跨資源一致性、特權操作及外部副作用經後端來源 Operation 執行。
- **MUST** Client SDK 存取由 Security Rules 授權，Admin SDK 存取由來源用例授權。
- **SHOULD** 單筆原子寫入使用原生寫入操作，無相依讀取的共同提交使用 Write Batch，依賴當前狀態的共同提交使用 Transaction。
- **MUST** 沿用既有 Firebase Client、Admin 及 Emulator 接線。
