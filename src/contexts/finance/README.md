# Finance 開發導覽

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

Finance 管理個人費用草稿、申報與人工核銷。Points 持有唯一帳本，Content 持有收據版次；群聊報帳不是核銷或結算，外部付款未由本域實現。

## 程式安置

- 申報與核銷查 `expense-claim`。確認原幣金額及申報時固定的收據版次。
- 調整預算查 `budget` 的容量與撥配守恆。審批及消耗查 `disbursement`，涉及積分餘額時追到 Points 的交易回執。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [費用草稿、固定收據與人工審核](../../../tests/integration/context-activation.test.ts)。
