# Google 台灣假日匯入

## Purpose

只接收指定公開日曆的完整單日事件。

```ts
decodeTaiwanCalendar(invalidCalendar) // → entire input rejected when an event spans multiple days
```

## Scope

Google iCal 台灣繁體中文格式的純解碼。

## Laws

### GOOGLE-CALENDAR-01

完整保留事件識別、日期、標題與分類原文。破損、未確認、重複欄位或非單日事件使整份輸入失效。

## Authority

Google 台灣公開日曆與 Resource Human 的日曆資料契約。

## Invariants

不從截斷或空白回應推定無假日。

## State Transitions

每份輸入獨立解析，不沿用上次結果。

## Edge Cases

折行、空白名稱、錯誤閏日、跨年與循環事件。

## Counterexamples

有效事件後出現未結束的事件，整份都不得採用。

## Known Limitations

不驗證網路狀態或 Google 公告的法律效力。

## Unresolved Design Decisions

外部版本持久化另行決定。
