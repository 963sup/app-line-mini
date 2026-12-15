# Points 開發導覽

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

企業統一發行、組織委派發放的內部獎勵積分，不代表貨幣或薪資。發行與扣除規則見[章程](CONTEXT.md)，交易入口見[操作與驗收](ports.md)。

## 程式安置

- 發行資格查 `program` 的發行者與 `authorization` 的組織歸附世代。
- 餘額和序號由 `account` 持有。發放、扣除與完整沖銷由 `transaction` 記錄。
- 帳本讀寫位於 `application/` 下的 `queries/ledger` 與 `commands/ledger`。跨域依賴由 `ports/out/ledger` 定義，RPC、組裝及持久化契約集中於 `contracts/`。

[Finance 財務治理](../finance/CONTEXT.md) 以根預算啟用發放治理，使用 Points 具名同作用域交易及來源回執；不建立第二帳本。
