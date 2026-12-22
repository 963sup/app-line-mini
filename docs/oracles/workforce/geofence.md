# 多地點打卡圍欄

## Purpose

確認簽到與簽退只需完整落入一個啟用的圍欄。

```ts
checkGeofences([], accuracy) // → skips distance test when no fence enabled
validObservation(undefined, 200000) // → false even without a fence
```

## Scope

使用同一筆定位精度與伺服器計算的公尺距離。

## Laws

### SITE-FENCE-01

未啟用圍欄時僅略過距離判定。任一完整包含定位誤差的圓即可放行，其他情況依證據分類。

### ATT-LOC-01

兩種新打卡均須提供有效定位，無圍欄亦同。定位最久 120 秒，裝置時鐘最多快 30 秒。

## Authority

Repository 地點設定與 Resource Human 定位規則。

## Invariants

排列順序不改變結果。僅相交不能通過。

## State Transitions

每次新打卡重新讀取當前限制，既有收據仍由來源先判定。

## Edge Cases

包含內切、外切、零誤差、缺少定位與無效數值。

## Counterexamples

只檢查第一個圓會拒絕落在第二個圓內的合法定位。

## Known Limitations

不驗證定位硬體與球面距離換算。

## Unresolved Design Decisions

不對跨圓聯集推斷精度範圍。
