/*
# Group work progress and repository rights

## Purpose

Keep progress previews and persisted transitions consistent even when a writer cannot review.

```ts
advanceWork(current, deliverChange, 'actor', 42) // → no delivery until the report is complete
canAdvanceWork(returnedReport, 'check') // → false until delivered again
```

## Scope

One active group binding with current repository access facts.

## Laws

### WORK-GROUP-01

Only a complete report can be delivered. Check precedes acceptance. Return reopens the report. Read, write, maintain and access management rights remain distinct.

## Authority

Channel group binding and LINE group work.

## Invariants

A successful step stores the actor, time and trimmed note and advances one safe version.

## State Transitions

Enumerate every step at entry, partial and complete report, delivery, check and acceptance.

## Edge Cases

Stale and overflowing versions, blank and long notes, missing and fractional progress.

## Counterexamples

A writer at 99 percent cannot deliver. Full access to an archived repository permits reading only.

## Known Limitations

Binding generation, presence, Project management and atomic audit writes need integration tests.

## Unresolved Design Decisions

None for the current workflow.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  advanceWork,
  canAdvanceWork,
  permitsWork,
} from '../../../src/contexts/communication/domain/channel-group-binding-group-work.policy.ts'
import type {
  GroupWork,
  WorkChange,
} from '../../../src/contexts/communication/domain/channel-group-binding-group-work.policy.ts'

const id = 'WORK-GROUP-01'
type Step = WorkChange['step']
type Stage = GroupWork['stage']
const steps: Array<Step> = ['report', 'deliver', 'check', 'accept', 'return']
type History = {
  name: string
  current?: GroupWork
  change: WorkChange
  preview?: boolean
  result?: GroupWork
}
const histories: Array<History> = []
const paths: Array<[Stage | undefined, number, Partial<Record<Step, Stage>>]> = [
  [undefined, 0, { report: 'reported' }],
  ['reported', 99, { report: 'reported' }],
  ['reported', 100, { report: 'reported', deliver: 'delivered' }],
  ['delivered', 100, { check: 'checked', return: 'reported' }],
  ['checked', 100, { accept: 'accepted', return: 'reported' }],
  ['accepted', 100, { report: 'reported' }],
]
const initial = { revision: 'r', version: 0, note: ' ok ', percent: 60, step: 'report' } as const
const saved = {
  version: 1,
  note: 'ok',
  by: 'actor',
  updatedAt: 42,
  stage: 'reported',
  percent: 60,
} as const
for (const [stage, percent, next] of paths) {
  for (const step of steps) {
    const target = next[step]
    histories.push({
      preview: !!target,
      name: [stage ?? 'start', percent, step].join(' '),
      current: stage
        ? { stage, percent, by: 'prior', updatedAt: 12, note: 'before', version: 3 }
        : undefined,
      change: { ...initial, step, version: stage ? 3 : 0 },
      result: target
        ? { ...saved, stage: target, percent: step === 'report' ? 60 : 100, version: stage ? 4 : 1 }
        : undefined,
    })
  }
}
for (const percent of [undefined, -1, 0, 0.5, 100, 101]) {
  histories.push({
    name: 'progress ' + percent,
    change: { ...initial, percent },
    result: percent === 0 || percent === 100 ? { ...saved, percent } : undefined,
  })
}
histories.push(
  { name: 'stale', current: saved, change: initial },
  { name: 'absent version', change: { ...initial, version: 1 } },
  {
    name: 'overflow',
    current: { ...saved, version: Number.MAX_SAFE_INTEGER },
    change: { ...initial, version: Number.MAX_SAFE_INTEGER },
  },
  { name: 'blank', change: { ...initial, note: '  ' } },
  { name: 'long', change: { ...initial, note: 'n'.repeat(1001) } },
  {
    name: 'limit',
    change: { ...initial, note: 'n'.repeat(1000) },
    result: { ...saved, note: 'n'.repeat(1000) },
  },
)
const read = {
  canRead: true,
  canWrite: false,
  canMaintain: false,
  canManageAccess: false,
  archived: false,
}
const all = { ...read, canWrite: true, canMaintain: true, canManageAccess: true }
const grants = [
  read,
  { ...read, canWrite: true },
  { ...read, canMaintain: true },
  { ...read, canManageAccess: true },
  { ...all, canRead: false },
  { ...all, archived: true },
  all,
]
const expectedRights = [
  'read',
  'read report deliver',
  'read check return',
  'read accept',
  '',
  'read',
  'read report deliver check accept return',
].map((row) => ['read', ...steps].map((right) => row.split(' ').includes(right)))
oracleProperty<History, unknown>({
  id,
  law: {
    statement:
      'Only a complete report can be delivered. Check precedes acceptance. Return reopens the report. Read, write, maintain and access management rights remain distinct.',
    authority: 'Channel group binding',
    limits: 'Valid binding and current repository facts.',
  },
  owns: [
    'src/contexts/communication/domain/channel-group-binding-group-work.policy.ts#canAdvanceWork',
    'src/contexts/communication/domain/channel-group-binding-group-work.policy.ts#advanceWork',
    'src/contexts/communication/domain/channel-group-binding-group-work.policy.ts#permitsWork',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.result ?? null, expectedRights, h.preview ?? true],
  driver(h, observe) {
    try {
      const rights = grants.map((g) => [
        permitsWork(g),
        ...steps.map((step) => permitsWork(g, step)),
      ])
      observe('work', [
        advanceWork(h.current, h.change, 'actor', 42) ?? null,
        rights,
        canAdvanceWork(h.current, h.change.step),
      ])
    } catch {
      observe('work', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('work', id, trace, [{ checkpoint: 'work', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'reject first report',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'work', value: [null, expectedRights, true] }],
    },
  ],
})
