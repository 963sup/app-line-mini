# Account 開發導覽

帳戶身分、Membership、直接 Owner、Team 與個人資料的來源；IAM 消費帳戶事實判斷有效資格。

**責任邊界：** 資源歸屬由 Repository、Project 持有；有效授權由 IAM 評估。

## 程式安置

| 位置                                          | 責任                           |
| --------------------------------------------- | ------------------------------ |
| [domain/group-binding](domain/group-binding/) | LINE 群組配對、在席及能力窗口 |
| [domain/user](domain/user/)                   | 自然人帳戶模型                 |
| [domain/username](domain/username/)           | 全平台名稱與改名收據           |
| [domain/enterprise](domain/enterprise/)       | 企業治理根                     |
| [domain/organization](domain/organization/)   | 組織治理根及歸附事實           |
| [domain/achievement](domain/achievement/)     | 個人成就                       |
| [domain/follow](domain/follow/)               | 追蹤關係                       |
| [domain/gist](domain/gist/)                   | 個人 Gist                      |
| [domain/identity](domain/identity/)           | LINE 身分對應                  |
| [domain/ownership](domain/ownership/)         | 共用治理、名冊及直接 Owner     |
| [domain/profile](domain/profile/)             | 個人資料與狀態                 |
| [domain/sponsors](domain/sponsors/)           | 贊助頁與收藏                   |
| [domain/team](domain/team/)                   | 團隊及企業歸附                 |
| [application/commands](application/commands/) | 具名寫入用例                   |
| [application/ports](application/ports/)       | 來源出站依賴                   |
| [application/queries](application/queries/)   | 查詢及投影用例                 |
| [application/services](application/services/) | 本域應用協調                   |
| [tests](tests/)                               | 本域規則及適用的契約、用例驗收 |

## 公開入口

[消費者與用途](../README.md#公開入口) · [index.ts](contracts/index.ts) · [client.ts](contracts/client.ts) · [application.ts](contracts/application.ts) · [persistence.ts](contracts/persistence.ts) · [operations](contracts/operations/)

## 開發路徑與驗收

[章程](CONTEXT.md) · [通用語言](language.md) · [模型](model.md) · [操作與驗收](ports.md) · [代表案例或實作](../../../tests/integration/resource-lifecycle.test.ts) · [作用域規則](AGENTS.md)

## 公開網址

- Repository 使用 `/{username}/{slug}`，Organization Team 使用 `/{username}/teams/{slug}`。擁有者先設定 Username，再於資源設定指定 Slug。顯示名稱不參與占名，原有 ID 路徑仍可用。
- [Account](application/commands/username/slug.ts) 在同一交易核對來源權限、世代、版本、目前與申請的鍵和操作者收據。Repository 封存後只能讀取，Team 設定需要組織管理權與 Team 進入資格。
- `accountSlugs` 分別儲存不可覆寫的名稱綁定、各世代現名和成功收據。移轉或重建不繼承舊世代名稱。解析需通過 Username 和來源的即時讀取資格，找不到或無權時不回傳目標。參見 [Core 契約](../../core/README.md) 和 [Emulator 案例](../../../tests/integration/account-slug.test.ts)。
