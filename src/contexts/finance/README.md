# Finance 開發導覽

個人費用草稿、申報、原幣金額、固定收據及獨立人工核銷。Points 持有唯一帳本。

**責任邊界：** Content 持有收據版次；群聊報帳不是核銷或結算，外部付款未由本域實現。

## 程式安置

| 位置                                          | 責任                     |
| --------------------------------------------- | ------------------------ |
| [domain/expense-claim](domain/expense-claim/) | 費用草稿、正式申報與核銷 |
| [domain/budget](domain/budget/)               | 預算容量及撥配守恆       |
| [domain/disbursement](domain/disbursement/)   | 財務意圖、審批及消耗     |

## 公開入口

[client.ts](contracts/client.ts) · [application.ts](contracts/application.ts) · [persistence.ts](contracts/persistence.ts) · [operations](contracts/operations/)

## 開發路徑與驗收

[操作與驗收](ports.md) · [費用草稿、固定收據與人工審核](../../../tests/integration/context-activation.test.ts)。
