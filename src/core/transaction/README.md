# transaction

## 路徑責任總覽

callback 可能重試；不得保留失效 Scope 或執行不可逆外部副作用。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["共同交易契約"]
    Root --> N1["TransactionScope · 不透明單次嘗試"]
    Root --> N2["UnitOfWork.run · 同一原子一致性邊界"]
    Root --> N3["Adapter · 重試與提交"]
    Root --> N4["來源 Ports · 共用同一 Scope"]
```

實作：[scope.ts](scope.ts) · [unit-of-work.ts](unit-of-work.ts)。
