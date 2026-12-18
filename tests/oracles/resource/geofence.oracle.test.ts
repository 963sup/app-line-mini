/*
# 多地點打卡圍欄

## Purpose

確認簽到與簽退只需完整落入一個啟用的圍欄。

## Scope

使用同一筆定位精度與伺服器計算的公尺距離。

## Laws

### SITE-FENCE-01

沒有啟用圍欄時放行。任一完整包含定位誤差的圓即可放行，其他情況依證據分類。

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
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { checkGeofences } from '../../../src/contexts/resource/domain/human/check-geofence.ts'
import type { FenceObservation } from '../../../src/contexts/resource/domain/human/check-geofence.ts'

type Sample = { fences: Array<FenceObservation>; accuracy: number }
const distances = [undefined, 0, 1, 9, 10, 11, 19, 20, 21, 30, 31, -1, Infinity, NaN]
const histories: Array<Sample> = [{ fences: [], accuracy: 0 }]
for (const accuracy of [0, 1, 10, 11, -1, NaN, Infinity]) {
  for (const distance of distances) {
    const f = { radius: 10, distance }
    histories.push({ fences: [f], accuracy })
    for (const other of [0, 10, 20, 21, 31])
      histories.push({ fences: [f, { radius: 20, distance: other }], accuracy })
  }
}
for (const radius of [0, -1, 0.5, Infinity, Number.MAX_SAFE_INTEGER + 1])
  histories.push({ fences: [{ radius, distance: 0 }], accuracy: 0 })
const id = 'SITE-FENCE-01'
oracleProperty<Sample, unknown>({
  id,
  law: {
    statement: 'One fence must contain the entire accuracy disk.',
    authority: 'Resource Human',
    limits: 'Distances in metres.',
  },
  owns: [
    'src/contexts/resource/domain/human/check-geofence.ts#checkGeofences',
    'src/contexts/resource/domain/human/check-geofence.ts#checkGeofence',
  ],
  histories,
  label: ({ fences, accuracy }) =>
    fences.map((f) => String(f.radius) + '/' + String(f.distance)).join(',') +
    ' ±' +
    String(accuracy),
  model: ({ fences, accuracy }) => {
    const states = fences.map(({ radius, distance }) => {
      if (!(
        accuracy >= 0 &&
        accuracy < Infinity &&
        Number.isSafeInteger(radius) &&
        radius >= 1 &&
        distance !== undefined &&
        distance >= 0 &&
        distance < Infinity
      ))
        return 'missing'
      const margin = radius - distance
      return margin >= accuracy ? 'inside' : margin >= -accuracy ? 'uncertain' : 'outside'
    })
    if (!states.length || states.includes('inside')) return 'ok'
    if (states.includes('missing')) return 'location-required'
    return states.includes('uncertain') ? 'location-inaccurate' : 'outside-geofence'
  },
  driver({ fences, accuracy }, observe) {
    observe('result', checkGeofences(fences, accuracy) ?? 'ok')
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    { name: 'missing result', law: id, history: { enumerated: 0 }, corrupt: () => [] },
  ],
})
