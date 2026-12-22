# 參與時段的當地日曆

## Purpose

以指定時區及版本標記參與時段，保留資料缺漏。

```ts
calendarSegments(input, edition) // → local-day segment durations sum to original observation
calendarSegments(observation, editionWithConflictingEventIds) // → rejects conflicting identity
```

## Scope

一筆觀測及一份日曆，日期涵蓋範圍包含首尾。

## Laws

### HUMAN-CALENDAR-01

按當地日期切割後總時長守恆。相同事件重送只列一次，身分衝突拒絕，未涵蓋與無事件可區分。

## Authority

Resource Human 人力領域模型與時段運算。

## Invariants

版本及來源隨結果保留。節慶不轉為法定假日。

## State Transitions

同一觀測可套用不同版本，不回寫觀測。

## Edge Cases

閏日、午夜、夏令時間、跳日、未結束時段及錯誤時區。

## Counterexamples

以固定 24 小時推算紐約春季換日會多算一小時。

## Known Limitations

測試選定時區與日期，不認定工時或給付，不涉及持久化。

## Unresolved Design Decisions

外部同步與版本保存由後續流程決定。
