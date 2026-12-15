# Content 開發導覽

管理公告、庫內檔案及固定版次、知識條目，以及受政策約束的群聊證據與已確認事項。

**責任邊界：** 來源 Repository 決定資源資格；Wiki、Discussion、Gist 由各來源管理。Content 持有群聊政策、證據、已確認事項與摘要訂閱。

## 程式安置

| 位置                                              | 責任                                                                          |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| [domain/announcement](domain/announcement/)       | 公告發布、修訂及撤回                                                          |
| [domain/knowledge-entry](domain/knowledge-entry/) | 固定證據、知識主張、驗證、發布與撤回，見[設計提案](knowledge-entry-design.md) |
| [domain/file](domain/file/)                       | 檔案與固定版次                                                                |

## 公開入口

[index.ts](contracts/index.ts) · [client.ts](contracts/client.ts) · [application.ts](contracts/application.ts) · [persistence.ts](contracts/persistence.ts) · [operations](contracts/operations/)

## 開發路徑與驗收

[操作與驗收](ports.md) · [公告收件、已讀與撤權](../../../tests/integration/context-activation.test.ts)。

群組配對及在席查核見 [Account](../account/CONTEXT.md#渠道綁定與交互)。

## 群聊與證據

[conversation](domain/conversation/) 維護政策、來源與人工決定，[confirmed-item](domain/confirmed-item/) 從有效證據推導可用事項並維護已確認的對話日期與提醒，[daily-digest](domain/daily-digest/) 管理訂閱與摘要時段。Content 負責到期篩選及工作分批入列。追蹤收集與審核時先查[對話用例](application/commands/conversation/)，讀取與揭露查[查詢](application/queries/conversation/)。跨模組交易見[對話架構](../../../docs/design/line-conversation-architecture.md)。
