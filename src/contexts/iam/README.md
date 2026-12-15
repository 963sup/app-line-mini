# Iam 開發導覽

依來源事實評估有效資格、存取及邀請核銷。

**責任邊界：** Account 持有名冊及直接 Owner；Repository 持有庫角色紀錄。

## 程式安置

| 位置                                                  | 責任                           |
| ----------------------------------------------------- | ------------------------------ |
| [domain/access-invitation](domain/access-invitation/) | 邀請生命週期                   |
| [domain/authorization](domain/authorization/)         | 有效角色及讀取資格             |
| [domain/membership](domain/membership/)               | 成員與 Owner 資格規則          |
| [application/commands](application/commands/)         | 具名寫入用例                   |
| [application/ports](application/ports/)               | 來源出站依賴                   |
| [application/queries](application/queries/)           | 查詢及投影用例                 |
| [tests](tests/)                                       | 本域規則及適用的契約、用例驗收 |

## 公開入口

[消費者與用途](../README.md#公開入口) · [index.ts](contracts/index.ts) · [client.ts](contracts/client.ts) · [application.ts](contracts/application.ts) · [persistence.ts](contracts/persistence.ts) · [operations](contracts/operations/)

## 開發路徑與驗收

[章程](CONTEXT.md) · [通用語言](language.md) · [模型](model.md) · [操作與驗收](ports.md) · [代表案例或實作](../../../tests/integration/access-invitations.test.ts) · [作用域規則](AGENTS.md)
