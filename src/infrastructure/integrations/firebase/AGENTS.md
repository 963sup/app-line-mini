# firebase

- **MUST** 由 Auth 驗證身分、App Check 驗證呼叫來源，Client Rules 與 Admin 用例分別授權；Firestore 與 Storage 存取預設拒絕。
- **MUST NOT** 在正式環境使用 App Check debug token。
- **MUST** 本地 SDK 讀寫前接到同一 demo 專案的 loopback Auth、Firestore、Storage，失聯即停止。
- **MUST** Firestore 交易回呼可重跑，相依寫入與待送紀錄原子提交，外部投遞在提交後執行；集合契約、查詢及索引需求由來源所有者決定。[專案接線](README.md)
