# Adapter 遷移 · telegram

- **MUST** 以 webhook.server.ts 組裝具名入站操作與出站能力。保留公開入口，驗證匯入模組不會註冊 Webhook 或發送訊息。
- **MUST** 本範圍完成切換及驗收後移除此檔，長期規則留在所屬 AGENTS.md。
