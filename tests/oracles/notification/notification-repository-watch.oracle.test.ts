/*
# Repository Watch window

## Purpose

Repository Watch owns the current recipient subscription window and eligible
activity kinds. Its checkpoint observes the effective window after each change
and the decision for activity before, at and after that window.

```ts
changeWatch(undefined, { mode: 'all' }, 10) // → active since 10
watchesActivity({ since: 10, policy: { mode: 'all' } }, 'issue', 9) // → false
```

## Scope

Pure subscription policy changes and activity eligibility.

## Laws

### NTF-WATCH-01

Every legal change returns a decision without throwing. A first watch or changed policy starts a new window; reading and replaying the
same effective policy preserve the window. Ending a watch closes the window.
Only selected activity at or after the current window is eligible. Ignoring retains a policy with no eligible activity.

## Authority

[Repository subscription](../../../docs/domain/repository.model.md#model-23) and
[Notification subscription](../../../docs/domain/notification.model.md#domain-subscription-cases).

## Invariants

Only activity within the current selected window qualifies.

## State Transitions

The reference model represents policies by a set of eligible kinds and the
start of the current window. Histories enumerate ordered pairs of changes,
including the same custom policy in different orders, cancellation and reads.
The driver observes the actual policy window and activity results. The checker
compares each transition with the independent set model.

## Edge Cases

Read, cancellation, empty custom selection, duplicate and reordered kinds, and exact time boundary.

## Counterexamples

Replaying an unchanged watch resets its start and excludes previously eligible activity.

## Known Limitations

The decision alone does not grant repository read access or establish delivery,
transaction persistence, or the REST subscription response.

## Unresolved Design Decisions

None for the adopted window law.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  changeWatch,
  watchesActivity,
} from '../../../src/contexts/communication/domain/notification-subscription-repository-watch.aggregate.ts'
import type {
  ActiveWatch,
  WatchChange,
  WatchKind,
} from '../../../src/contexts/communication/domain/notification-subscription-repository-watch.aggregate.ts'

const id = 'NTF-WATCH-01'
const kinds: Array<WatchKind> = ['issue', 'pull', 'discussion']
const policies: Array<WatchChange | undefined> = [
  undefined,
  { mode: 'participating' },
  { mode: 'all' },
  { mode: 'ignored' },
  ...Array.from({ length: 8 }, (_, mask): WatchChange => ({
    mode: 'custom',
    kinds: kinds.filter((_kind, index) => !!(mask & (1 << index))),
  })),
  { mode: 'custom', kinds: ['pull', 'issue'] },
  { mode: 'custom', kinds: ['issue', 'issue'] },
]
const histories = policies.flatMap((_, first) =>
  policies.map((_policy, second) => [first, second, first]),
)
const times = [10, 20, 30]
const probes = [9, 10, 11, 19, 20, 21, 29, 30, 31]

oracleProperty<Array<number>, unknown>({
  id,
  law: {
    statement:
      'Every legal change returns a decision without throwing. First watch or policy change starts a new window; reads and equivalent replay retain it; ending a watch closes it; only selected activity in the window qualifies.',
    authority: 'docs/domain/repository.model.md#model-23',
    limits:
      'Pure Watch decision; no authorization, persistence, REST projection or delivery claim.',
  },
  owns: [
    'src/contexts/communication/domain/notification-subscription-repository-watch.aggregate.ts#changeWatch',
    'src/contexts/communication/domain/notification-subscription-repository-watch.aggregate.ts#watchesActivity',
  ],
  histories: { enumerated: histories },
  label: (h) => h.join('-'),
  // Set equality, not production policy normalization or array comparison.
  model(h) {
    let start: number | null = null
    let mode: 'all' | 'custom' | 'ignored' | null = null
    let selected = new Set<WatchKind>()
    return h.map((index, step) => {
      const intent = policies[index]
      if (intent) {
        const requested = new Set(
          intent.mode === 'all' ? kinds : intent.mode === 'custom' ? intent.kinds : [],
        )
        if ((!requested.size && intent.mode !== 'ignored') || intent.mode === 'participating') {
          start = null
          mode = null
        } else if (
          mode !== intent.mode ||
          requested.size !== selected.size ||
          [...requested].some((kind) => !selected.has(kind))
        ) {
          start = times[step]
          mode = intent.mode
        }
        selected = requested
      }
      return [
        start,
        mode,
        kinds.filter((kind) => selected.has(kind)),
        probes.flatMap((time) =>
          kinds.map((kind) => start !== null && time >= start && selected.has(kind)),
        ),
      ]
    })
  },
  driver(h, observe) {
    let watch: ActiveWatch | undefined
    try {
      observe(
        'result',
        h.map((index, step) => {
          watch = changeWatch(watch, policies[index], times[step])
          const current = watch
          return [
            current?.since ?? null,
            current?.policy.mode ?? null,
            kinds.filter(
              (kind) =>
                !!current &&
                (current.policy.mode === 'all' ||
                  (current.policy.mode === 'custom' && current.policy.kinds.includes(kind))),
            ),
            probes.flatMap((time) => kinds.map((kind) => watchesActivity(current, kind, time))),
          ]
        }),
      )
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'watch start reset by replay',
      law: id,
      history: { enumerated: 2 * policies.length + 2 },
      corrupt(trace) {
        const values = structuredClone(trace[0].value) as Array<Array<unknown>>
        values[1][0] = 20
        return [{ checkpoint: 'result', value: values }]
      },
    },
  ],
})
