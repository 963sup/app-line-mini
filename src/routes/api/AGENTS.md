# HTTP API

- **MUST** 將 HTTP 方法及 URL 接線放於 Directory Route，具名請求／結果映射放於 handlers；依 [API 路由對照表](README.md) 與來源 Operation Contract 維持已發布傳輸行為。
- **MUST NOT** 由 HTTP Handler 定義平行業務政策、直接持久化或將請求提供的 Actor 當作可信 Principal。
- **MUST** 新增、刪除或調整 HTTP 路由、方法或契約後依 [Operation 開發指南](../../../docs/development/operations.md) 同步生成 API 清冊並驗證；不以手改生成清冊代替接線。
