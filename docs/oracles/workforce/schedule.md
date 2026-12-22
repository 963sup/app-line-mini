# 個人排班與國定假日

## Purpose

區分原班表、有效應工作時段和待補假日期。

```ts
resolveSchedule(plan, calendar) // → no normal segments on rest days
resolveSchedule(invalidTransferPlan, calendar) // → rejects transfer without effective agreement
```

## Scope

單一人員、班表版本與已驗證的日曆版本。由來源確認適用假日與個別約定。

## Laws

### HUMAN-SCHEDULE-01

工作日有正長度且不重疊的當地班段。休息日與例假不排正常工作。調移恢復原工作日，補假保留原休假性質。每個目標工作日只承接一日，無有效約定不得移動。

## Authority

Human 排班模型及勞動部國定假日調移與補假說明。

## Invariants

保留原班段、個別同意依據及來源版本。重排輸入不影響有效日期。

## State Transitions

原工作日遇適用假日免出勤。休息日與例假遇假日先列待補，指定別的工作日後解除待補。

## Edge Cases

相鄰班段、午夜、時區跳日、重複日期、錯誤版本及跨人員約定。

## Counterexamples

直接用星期六代表休息日會誤判輪班人員。把所有補假視為調移會使例假變成工作日。

## Known Limitations

不驗證同意文件真偽、排班發布權限、週期合規或薪資。

## Unresolved Design Decisions

班表持久化及發布流程另定。
