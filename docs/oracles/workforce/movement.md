# 跨庫移動核對

## Purpose

取消和抵達只能結束同一趟移動。

```ts
matchesMovement(trip, row, changedSource) // → false when source generation differs
```

## Scope

比較本人全域移動、出發庫紀錄與請求範圍。

## Laws

### ATT-MOVE-01

移動識別碼、開始時間、來源和目的地的擁有者、儲存庫及世代必須全部相符。

## Authority

Resource Human

## Invariants

任何單一欄位不符或缺少目的地、來源與目的地同庫，均不得結束該趟移動。

## State Transitions

核對成功後才可取消或抵達。

## Edge Cases

缺少目的地，儲存庫轉移。

## Counterexamples

只比對儲存庫無法排除前一趟移動。

## Known Limitations

交易競爭另以模擬器驗證。

## Unresolved Design Decisions

無。
