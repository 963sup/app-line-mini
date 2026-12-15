# Content 開發導覽

Content 管理公告、檔案版次與知識條目。來源 Repository 決定資源資格；Wiki、Discussion、Gist 由各來源管理。Content 持有群聊政策、證據、已確認事項與摘要訂閱。

## 程式安置

- 公告發布、修訂與撤回由 `announcement` 管理。庫內檔案與固定版次由 `file` 管理。
- 知識條目的主張、證據、驗證及發布由 `knowledge-entry` 管理。規劃中的能力另見[設計提案](knowledge-entry-design.md)。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [公告收件、已讀與撤權](../../../tests/integration/context-activation.test.ts)。

## 群聊與證據

群組配對及在席查核見 [Account](../account/CONTEXT.md#渠道綁定與交互)。

`conversation` 維護政策、來源與人工決定，`confirmed-item` 從有效證據推導可用事項並維護已確認的對話日期與提醒，`daily-digest` 管理訂閱與摘要時段。Content 負責到期篩選及工作分批入列。追蹤收集與審核時先查[對話用例](application/commands/conversation/)，讀取與揭露查[查詢](application/queries/conversation/)。跨模組交易見[對話架構](../../../docs/design/line-conversation-architecture.md)。
