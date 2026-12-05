# Notification

Notification 維護接收者的收件匣狀態。Repository 對 Issue 的指派變更與指派事件一併提交。以接收者、Issue ID、來源版本識別一次通知，同一操作者重送同一次指派只產生一個事實。解除後再指派給同一人屬於新的版本。

| 入口 | 授權與一致性 | 驗收 |
| --- | --- | --- |
| [讀取收件匣](../../../docs/features/notification.read-inbox.md) | 由 Session 辨識接收者，查詢時從來源重新取得可讀 Issue 的標題與定位。 | 撤權後隱藏舊通知及來源資訊。 |
| [更新個人狀態](../../../docs/features/notification.set-notice-state.md) | 已讀、保存及完成獨立寫入；資料庫寫入時重驗事件接收者與來源權限。 | 其他使用者不能改動該通知，重送同一設定維持相同結果。 |

現行事件來源為 Issue 指派。Repository Watch、個別資源 Subscription 與其他通知原因依[領域規範](AGENTS.md)另行驗收。[Firestore Emulator測試](tests/application/set-notice-state.test.ts) · [收件匣與來源導航](../../../tests/browser/workspace-navigation.spec.ts)
