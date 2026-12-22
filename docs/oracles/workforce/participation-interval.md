# Human 有效區間配對與操作

## Purpose

Workforce 決定休息與移動的有效區間，查詢與新命令一致使用當前配對。歷史紀錄不能取代有效指標。

```ts
changeParticipationInterval(active, input, now) // → no new interval when an active pointer exists
movementIntervalAction(currentMovement, trip, mismatchedSource) // → no cancellation action for another source generation
```

## Scope

來源已解析本人、作用域與世代，讀取有效休息、移動及全域旅程；時間由呼叫端提供。

## Laws

### HUMAN-INTERVAL-01

合法新區間須無有效指標，結束須配對同一本人、種類及識別，且兩端皆為有效非負毫秒而不逆序；拒絕不產生新區間。

### HUMAN-INTERVAL-02

可用操作只包含當前可成立的新休息、結束休息、或同趟旅程取消。指標缺失或目的地、來源、世代、時間不相符不得授予結束操作。

## Authority

Workforce 領域模型「參與配對」「人力紀錄」及不變量「人力操作」；RG-05、RG-06。旅程核對沿用 ATT-MOVE-01。

## Invariants

同一瞬間可合法結束；遺失指標、逆序、關閉、錯配本人或區間種類不可完成。移動與休息各自配對。

## State Transitions

無配對可開始休息；具合法配對可結束。具目的地的旅程只能在來源核對後取消，缺少目的地時拒絕直接結束或取消。

## Edge Cases

來源與目的地同庫、零、日期上限、負數、非整數、非有限值、同瞬間；識別與來源、目的地任一欄位錯配。

## Counterexamples

歷史仍有 open 紀錄但當前沒有指標，或裝置時鐘早於區間開始時，不可提供結束或取消行為。

## Known Limitations

Oracle 不推定使用者資格、實際授權、收據、FireStore 指標建立或共同交易；應用回歸驗證來源 RPC 解析、重驗與無寫入。

## Unresolved Design Decisions

無。
