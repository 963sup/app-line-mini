# RPC Server Functions

- **MUST** 依 [RPC 導覽](README.md) 以來源 Context 及具名能力安置 .functions.ts，經來源 Schema、可信 Principal 與 Bootstrap 具名操作接線。
- **MUST NOT** 在 Server Function 重建業務邏輯、直接讀寫資料庫、信任用戶提供的身分，或以通用 RPC 分派反向定義領域。
- **MUST** 變更 RPC 時核對 Operation ID、輸入／輸出、合法動作、相容入口及正式授權行為。
