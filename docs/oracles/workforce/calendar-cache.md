# 台灣假日快取讀取

## Purpose

明確指定的版本只讀歷史，未指定版本依時效判定。

```ts
calendarLookup(version, head, now) // → specified valid version never fetches remotely
calendarLookup(undefined, freshHead, now) // → uses existing version within six hours
```

## Scope

公開台灣日曆單一指標的讀取選擇。

## Laws

### HUMAN-CALENDAR-CACHE-01

指定合法版本永不轉往線上。未指定時，六小時內使用現有版本，屆期帶原修訂序號更新。無指標從零開始。

## Authority

Human 參與日曆的快取與版本契約。

## Invariants

版本不受當前指標影響，時鐘倒退拒絕讀取最新版本。

## State Transitions

到期即更新，更新時由持久層驗證修訂序號。

## Edge Cases

毫秒邊界、錯誤版本與無效時鐘。

## Counterexamples

恰滿六小時仍沿用舊版本會延遲更新。

## Known Limitations

交易與網路另以模擬器驗證。

## Unresolved Design Decisions

六小時為初始快取設定。
