# 每日工時候選

## Purpose

核對每一毫秒的候選歸類。

```ts
assessWorkDay(input) // → normal time only within both quotas and scheduled segments, all other valid milliseconds counted once as candidates
```

## Scope

同一來源當地日的觀測、可扣休息與已解析班段。

## Laws

### HUMAN-WORK-01

每個有效毫秒消耗每日和週期額度，額度內且在班段者才是正常工時，其餘只列一次候選。

## Authority

Workforce 工時候選政策與已確認班表。

## Invariants

正常與候選之和等於有效工時，重送和重疊扣除均不重計。

## State Transitions

已結束的觀測才進入計算。

## Edge Cases

空班段、跨額度、逆序、重複與零額度。

## Counterexamples

先計班內再套上限會忽略早到已消耗的額度。

## Known Limitations

以短整數時間軸逐毫秒驗證。切日及資料授權另驗。

## Unresolved Design Decisions

薪資與補休由後續審核決定。
