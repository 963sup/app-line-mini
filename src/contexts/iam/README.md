# IAM 開發導覽

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

IAM 依來源事實判定有效資格、存取及邀請核銷。Account 持有名冊及直接 Owner；Repository 持有庫角色紀錄。

## 程式安置

- 判定目前能否讀取或管理資源，從 `authorization` 查有效角色與操作資格。
- 處理成員或 Owner 資格變更，從 `membership` 查限制，再回到名冊所有者確認寫入。
- 處理邀請時，從 `access-invitation` 查期限與核銷條件。接受後的實際存取仍依當前資格判定。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [邀請核銷、到期與撤權](../../../tests/integration/access-invitations.test.ts)。
