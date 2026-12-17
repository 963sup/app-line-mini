# Adapter 遷移 · group-binding

- **MUST** 修改 GroupBindingSettings 時同步核對消費方、持久化實作與測試替身。驗證條件寫入衝突、回滾及時間語意，禁止洩漏 SDK 與原生交易。
- **MUST** 本範圍完成切換及驗收後移除此檔，長期規則留在所屬 AGENTS.md。
