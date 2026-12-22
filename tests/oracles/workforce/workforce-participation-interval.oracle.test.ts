/*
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
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  availableParticipationIntervalActions,
  changeParticipationInterval,
  movementIntervalAction,
} from '../../../src/contexts/operations/domain/workforce-participation-interval.aggregate.ts'
import type { Movement } from '../../../src/contexts/operations/domain/workforce-movement.entity.ts'

const subject = 'member'
const origin = { ownerId: 'org-a', repositoryId: 'source', ownerGeneration: 3 }
const destination = { ownerId: 'org-b', repositoryId: 'destination', ownerGeneration: 4 }
type Interval = NonNullable<Parameters<typeof changeParticipationInterval>[0]>
type MovementInterval = NonNullable<Parameters<typeof movementIntervalAction>[0]>
const breakRow: Interval = { id: 'break-id', subject, kind: 'break', from: 10 }
const moveRow: MovementInterval = {
  id: 'move-id',
  subject,
  kind: 'movement',
  from: 10,
  destination,
}
const journey: Movement = { id: moveRow.id, from: moveRow.from, origin, destination }
const times = [0, 9, 10, 11, 8.64e15, -1, 0.5, 8.64e15 + 1, NaN, Infinity]

// The model interprets identity as a tuple and time as the JS Date domain, not production predicates.
const validTime = (value: number) => value >= 0 && new Date(value).getTime() === value
const pair = (row: Interval) => JSON.stringify([row.subject, row.kind, row.id])
const endpoint = (value: Movement['origin']) =>
  JSON.stringify([value.ownerId, value.repositoryId, value.ownerGeneration])
function endable(row: Interval | undefined, key: string, now: number): boolean {
  return (
    row !== undefined &&
    pair(row) === key &&
    row.until === undefined &&
    validTime(row.from) &&
    validTime(now) &&
    row.from <= now
  )
}

type Transition = {
  active?: Interval
  input: Parameters<typeof changeParticipationInterval>[1]
  now: number
}
const intervals = (row: Interval): Array<Interval | undefined> => [
  undefined,
  row,
  { ...row, id: 'different' },
  { ...row, subject: 'other' },
  { ...row, kind: row.kind === 'break' ? 'movement' : 'break' },
  { ...row, until: 10 },
  ...times.map((from) => ({ ...row, from })),
]
const transitions: Array<Transition> = []
for (const row of [breakRow, moveRow])
  for (const active of intervals(row))
    for (const now of times)
      for (const endId of [undefined, row.id, 'different'])
        transitions.push({ active, now, input: { id: 'new-id', subject, kind: row.kind, endId } })

const transitionLaw = 'HUMAN-INTERVAL-01'
oracleProperty<Transition, unknown>({
  id: transitionLaw,
  law: {
    statement:
      'Only a free pairing can start; only its matching valid nondecreasing interval can end.',
    authority:
      'Workforce model and Workforce invariants: Human participation pairing and intervals.',
    limits: 'Resolved active interval, not persistence or authorization.',
  },
  owns: [
    'src/contexts/operations/domain/workforce-participation-interval.aggregate.ts#changeParticipationInterval',
  ],
  histories: transitions,
  model: ({ active, input, now }) => {
    const requested = JSON.stringify([input.subject, input.kind, input.endId])
    const possible =
      input.endId === undefined
        ? active === undefined && validTime(now)
        : endable(active, requested, now)
    if (!possible) return { status: 'conflict' }
    return {
      status: 'ok',
      interval:
        input.endId === undefined
          ? { id: input.id, subject: input.subject, kind: input.kind, from: now, status: 'open' }
          : { ...active, until: now, status: 'closed' },
    }
  },
  driver({ active, input, now }, observe) {
    try {
      observe('result', changeParticipationInterval(active, input, now))
    } catch {
      observe('result', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('result', transitionLaw, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'lost legal start',
      law: transitionLaw,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: { status: 'conflict' } }],
    },
  ],
})

type Availability = {
  currentBreak?: Interval
  currentMovement?: MovementInterval
  journey?: Movement
  source: Movement['origin']
  now: number
}
const availability: Array<Availability> = []
for (const now of times) {
  for (const currentBreak of intervals(breakRow))
    availability.push({ currentBreak, currentMovement: moveRow, journey, source: origin, now })
  for (const currentMovement of [...intervals(moveRow), { ...moveRow, destination: undefined }])
    availability.push({ currentBreak: breakRow, currentMovement, journey, source: origin, now })
  availability.push({ currentBreak: undefined, currentMovement: undefined, source: origin, now })
}
for (const changedJourney of [
  undefined,
  { ...journey, id: 'other' },
  { ...journey, from: 9 },
  { ...journey, origin: { ...origin, ownerId: 'other' } },
  { ...journey, origin: { ...origin, repositoryId: 'other' } },
  { ...journey, origin: { ...origin, ownerGeneration: 1 } },
  { ...journey, destination: { ...destination, ownerId: 'other' } },
  { ...journey, destination: { ...destination, repositoryId: 'other' } },
  { ...journey, destination: { ...destination, ownerGeneration: 1 } },
])
  availability.push({ currentMovement: moveRow, journey: changedJourney, source: origin, now: 11 })

availability.push({
  currentMovement: { ...moveRow, destination: origin },
  journey: { ...journey, destination: origin },
  source: origin,
  now: 11,
})

function expectedMovement(
  row: MovementInterval | undefined,
  trip: Movement | undefined,
  source: Movement['origin'],
) {
  if (!row) return null
  if (row.kind !== 'movement' || row.until !== undefined || !row.destination) return null
  if (!trip || row.destination.repositoryId === source.repositoryId) return null
  const local = [row.id, row.from, endpoint(source), endpoint(row.destination)]
  const global = [trip.id, trip.from, endpoint(trip.origin), endpoint(trip.destination)]
  return JSON.stringify(local) === JSON.stringify(global) ? 'cancelMovement' : null
}
const capabilityLaw = 'HUMAN-INTERVAL-02'
oracleProperty<Availability, unknown>({
  id: capabilityLaw,
  law: {
    statement: 'Fresh interval actions follow the current pairing and same journey, never history.',
    authority: 'Workforce model and Workforce invariants: Human operations; ATT-MOVE-01.',
    limits:
      'Current resolved facts; the application checks archive, identity, ownership, receipts and transactions.',
  },
  owns: [
    'src/contexts/operations/domain/workforce-participation-interval.aggregate.ts#availableParticipationIntervalActions',
    'src/contexts/operations/domain/workforce-participation-interval.aggregate.ts#movementIntervalAction',
  ],
  histories: availability,
  model: ({ currentBreak, currentMovement, journey: trip, source, now }) => {
    const movement = expectedMovement(currentMovement, trip, source)
    const actions: Array<{ action: string; targetId?: string }> = []
    if (currentBreak === undefined && validTime(now)) actions.push({ action: 'startBreak' })
    if (
      currentBreak &&
      endable(currentBreak, JSON.stringify([subject, 'break', currentBreak.id]), now)
    )
      actions.push({ action: 'endBreak', targetId: currentBreak.id })
    if (
      currentMovement &&
      movement &&
      endable(currentMovement, JSON.stringify([subject, 'movement', currentMovement.id]), now)
    )
      actions.push({ action: movement, targetId: currentMovement.id })
    return { movement, actions: actions.sort((a, b) => a.action.localeCompare(b.action)) }
  },
  driver({ currentBreak, currentMovement, journey: trip, source, now }, observe) {
    try {
      observe('result', {
        movement: movementIntervalAction(currentMovement, trip, source) ?? null,
        actions: availableParticipationIntervalActions(
          subject,
          currentBreak,
          currentMovement,
          trip,
          source,
          now,
        ).sort((a, b) => a.action.localeCompare(b.action)),
      })
    } catch {
      observe('result', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('result', capabilityLaw, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'history falsely supplies end action',
      law: capabilityLaw,
      history: { enumerated: 0 },
      corrupt: () => [
        {
          checkpoint: 'result',
          value: {
            movement: 'cancelMovement',
            actions: [{ action: 'endBreak', targetId: breakRow.id }],
          },
        },
      ],
    },
  ],
})
