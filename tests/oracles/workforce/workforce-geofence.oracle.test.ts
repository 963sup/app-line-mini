/*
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
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { validObservation } from '../../../src/contexts/operations/domain/workforce-attendance-location.vo.ts'
import { checkGeofences } from '../../../src/contexts/operations/domain/workforce-attendance-check-geofence.specification.ts'
import type { FenceObservation } from '../../../src/contexts/operations/domain/workforce-attendance-check-geofence.specification.ts'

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
    'src/contexts/operations/domain/workforce-attendance-check-geofence.specification.ts#checkGeofences',
    'src/contexts/operations/domain/workforce-attendance-check-geofence.specification.ts#checkGeofence',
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

const sample = { latitude: 25, longitude: 121, accuracy: 5, capturedAt: 200000 }
const observations: Array<{ location?: typeof sample | null; valid: boolean; now?: number }> = [
  { location: null, valid: false },
  { valid: false },
  { location: sample, valid: true },
  { location: { ...sample, capturedAt: 1 }, now: 1, valid: true },
  { location: { ...sample, capturedAt: 0 }, now: 1, valid: false },
  { location: { ...sample, capturedAt: -1 }, now: 1, valid: false },
]
for (const [key, good, bad] of [
  ['latitude', [-90, 0, 90], [-91, 91, NaN, Infinity]],
  ['longitude', [-180, 0, 180], [-181, 181, NaN, Infinity]],
  ['accuracy', [0, 1], [-1, NaN, Infinity]],
  ['capturedAt', [80000, 80001, 229999, 230000], [79999, 230001, 200000.5, NaN]],
] as const) {
  for (const valid of [true, false])
    for (const value of valid ? good : bad)
      observations.push({ location: { ...sample, [key]: value }, valid })
}
const evidenceLaw = 'ATT-LOC-01'
oracleProperty<(typeof observations)[number], unknown>({
  id: evidenceLaw,
  law: {
    statement: 'New attendance requires valid fresh location independent of fences.',
    authority: 'Resource Human',
    limits: 'Client coordinates are not hardware attestation.',
  },
  owns: ['src/contexts/operations/domain/workforce-attendance-location.vo.ts#validObservation'],
  histories: observations,
  label: (s) => String(observations.indexOf(s)) + JSON.stringify(s),
  model: (s) => s.valid,
  driver(s, observe) {
    try {
      observe('result', validObservation(s.location, s.now ?? 200000))
    } catch {
      observe('result', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('result', evidenceLaw, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '缺少定位仍通過',
      law: evidenceLaw,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: true }],
    },
  ],
})
