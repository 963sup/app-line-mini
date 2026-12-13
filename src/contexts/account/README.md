# Account 開發導覽

帳戶身分、Membership、直接 Owner、Team 與個人資料的來源；IAM 消費帳戶事實判斷有效資格。

**責任邊界：** 資源歸屬由 Repository、Project 持有；有效授權由 IAM 評估。

## 目錄樹

```text
account/
├── application/
├── contracts/
├── domain/
└── tests/
```

## 程式安置

| 位置                                          | 責任                           |
| --------------------------------------------- | ------------------------------ |
| [domain/user](domain/user/)                   | 自然人帳戶模型                 |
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

| 位置                                                 | 消費用途                |
| ---------------------------------------------------- | ----------------------- |
| [contracts/index.ts](contracts/index.ts)             | 其他 Context 的公開契約 |
| [contracts/client.ts](contracts/client.ts)           | 客戶端公開契約          |
| [contracts/application.ts](contracts/application.ts) | Bootstrap 組裝入口      |
| [contracts/persistence.ts](contracts/persistence.ts) | 持久化 Port 與資料協定  |
| [contracts/operations](contracts/operations/)        | 具名入站操作契約        |

## 開發路徑與驗收

從 [章程](CONTEXT.md) 確認能力是否生效，依 [通用語言](language.md)、[模型](model.md) 和 [操作與驗收](ports.md) 定位唯一所有者、具名用例與 Port；跨域依 [Domain Map](../domain-map.md) 及 [Context 公開入口規則](../README.md#公開入口)。技術接線依 [Bootstrap](../../bootstrap/README.md) 與 [Infrastructure](../../infrastructure/README.md)；未交付能力不因目錄存在而視為已實作。

驗收入口：[本域操作與驗收](ports.md) · [代表案例或實作](../../../tests/integration/resource-lifecycle.test.ts) · [Operation 清冊](../../../docs/development/operations.md)。實際工作依 [作用域規則](AGENTS.md) 選擇最小充分的架構、契約與行為檢查。
