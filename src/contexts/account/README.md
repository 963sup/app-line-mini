# Account 開發導覽

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

Account 管理帳戶身分、成員名冊、直接 Owner、Team 與個人資料。資源歸屬由 Repository、Project 持有；有效授權由 IAM 評估。

## 程式安置

- 登入與註冊先區分自然人帳戶（`user`）、LINE 身分（`identity`）與公開名稱（`username`）。
- 調整成員資格時，從 `ownership` 核對直接 Owner 和名冊，再查 `enterprise`、`organization` 與 `team` 的歸附關係。群組配對與在席狀態由 `group-binding` 管理。
- 個人資料、追蹤、Gist、贊助、成就與提醒分別由 `profile`、`follow`、`gist`、`sponsors`、`achievement`、`reminder` 管理。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [刪除帳戶與重試身分清理](../../../tests/integration/resource-lifecycle.test.ts)。

## 公開網址

- Repository 使用 `/{username}/{slug}`，Organization Team 使用 `/{username}/teams/{slug}`。擁有者先設定 Username，再於資源設定指定 Slug。顯示名稱不參與占名，原有 ID 路徑仍可用。
- [Account](application/commands/username/slug.ts) 在同一交易核對來源權限、世代、版本、目前與申請的鍵和操作者收據。Repository 封存後只能讀取，Team 設定需要組織管理權與 Team 進入資格。
- `accountSlugs` 分別儲存不可覆寫的名稱綁定、各世代現名和成功收據。移轉或重建不繼承舊世代名稱。解析需通過 Username 和來源的即時讀取資格，找不到或無權時不回傳目標。參見 [Core 契約](../../core/README.md) 和 [Emulator 案例](../../../tests/integration/account-slug.test.ts)。
