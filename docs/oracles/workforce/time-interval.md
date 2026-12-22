# 參與時段集合

## Purpose

同一人、同一範圍的觀測時段可合併、求交集、扣除及切割。

```ts
partitionIntervals(a, 'union', b, cuts) // → each millisecond counted once, cuts preserve duration
intervalDuration(unclosedSpan) // → no valid duration
```

## Scope

以毫秒計算已結束時段，呼叫端指定切點。

## Laws

### HUMAN-TIME-01

每毫秒依集合關係最多計入一次，切割不改變總長。未結束、逆序或越界輸入不得產出部分結果。

## Authority

Resource Human 人力領域模型的時段運算規則。

## Invariants

半開區間相接不重疊，重送與順序不影響結果。

## State Transitions

開放觀測保留到結束後才能計算。

## Edge Cases

涵蓋空集合、零長度、重複扣除、台北午夜及日期上限。

## Counterexamples

重複扣除同一毫秒會低估時長。

## Known Limitations

不推定班表、休息資格、工時或給付。

## Unresolved Design Decisions

法定工作日邊界由後續政策定義。
