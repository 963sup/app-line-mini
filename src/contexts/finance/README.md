# Finance 開發導覽

個人費用草稿、申報、原幣金額、固定收據及獨立人工核銷。Points First 財務治理從 [章程](CONTEXT.md)、[模型](model.md) 與 [Ports](ports.md) 進入；Points 維持唯一帳本。

**責任邊界：** Content 持有收據版次；群聊報帳不是核銷或結算，外部付款未由本域實現。

## 程式安置

| 位置                                          | 責任                     |
| --------------------------------------------- | ------------------------ |
| [domain/expense-claim](domain/expense-claim/) | 費用草稿、正式申報與核銷 |
| [application/commands](application/commands/) | 具名寫入用例             |
| [application/ports](application/ports/)       | 來源出站依賴             |
| [application/queries](application/queries/)   | 查詢及投影用例           |
| [domain/budget](domain/budget/)               | 預算容量及撥配守恆       |
| [domain/disbursement](domain/disbursement/)   | 財務意圖、審批及消耗     |

## 公開入口

[消費者與用途](../README.md#公開入口) · [client.ts](contracts/client.ts) · [application.ts](contracts/application.ts) · [persistence.ts](contracts/persistence.ts) · [operations](contracts/operations/)

## 開發路徑與驗收

[章程](CONTEXT.md) · [通用語言](language.md) · [模型](model.md) · [操作與驗收](ports.md) · [代表案例或實作](../../../tests/integration/context-activation.test.ts) · [作用域規則](AGENTS.md)
