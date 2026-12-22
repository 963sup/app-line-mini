/*
# Bookmark

## Purpose

Protect the social bookmark decision across the ownership transfer.

```ts
changeSavedSponsors([], 'a', true, false) // → not-found
changeSavedSponsors(['a', 'b'], 'a', false, false) // → ok, ids ['b']
```

## Scope

changeSavedSponsors on immutable input snapshots.

## Laws

### SPN-01

Saving requires publication and at most 100 distinct entries. Removal survives withdrawal.

## Authority

Social domain, changeSavedSponsors decision and the Phase 5 transfer register.

## Invariants

Reject the invalid example without changing the supplied facts.

## State Transitions

Compare each decision and its original inputs with the approved table.

## Edge Cases

withdrawn, last slot, full, replay, withdrawn removal, remove absent.

## Counterexamples

withdrawal ignored.

## Known Limitations

Caller authentication and storage transactions are checked separately.

## Unresolved Design Decisions

None within this decision.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { changeSavedSponsors } from '../../../src/contexts/engagement/domain/social-sponsors-sponsor-page.aggregate.ts'

const id = 'SPN-01'
const histories: Array<{
  name: string
  args: Parameters<typeof changeSavedSponsors>
  expected: unknown
}> = [
  { name: 'withdrawn', args: [[], 'a', true, false], expected: { status: 'not-found' } },
  {
    name: 'last slot',
    args: [Array.from({ length: 99 }, (_, i) => String(i)), '99', true, true],
    expected: {
      status: 'ok',
      ids: Array.from({ length: 100 }, (_, i) => String(i)),
    },
  },
  {
    name: 'full',
    args: [Array.from({ length: 100 }, (_, i) => String(i)), 'z', true, true],
    expected: { status: 'conflict', message: '最多可收藏 100 個贊助頁。' },
  },
  {
    name: 'replay',
    args: [['a', 'b'], 'a', true, true],
    expected: { status: 'ok', ids: ['a', 'b'] },
  },
  {
    name: 'withdrawn removal',
    args: [['a', 'b'], 'a', false, false],
    expected: { status: 'ok', ids: ['b'] },
  },
  { name: 'remove absent', args: [[], 'a', false, true], expected: { status: 'ok', ids: [] } },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'Saving requires publication and at most 100 distinct entries. Removal survives withdrawal.',
    authority: 'social charter',
    limits: 'Pure decision only.',
  },
  owns: [
    'src/contexts/engagement/domain/social-sponsors-sponsor-page.aggregate.ts#changeSavedSponsors',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.args],
  driver(h, observe) {
    const args = structuredClone(h.args)
    let result: unknown
    try {
      result = changeSavedSponsors(...args)
    } catch {
      result = 'unexpected exception'
    }
    observe('result', [result, args])
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'withdrawal ignored',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [
        { checkpoint: 'result', value: [{ status: 'ok', ids: ['a'] }, histories[0].args] },
      ],
    },
  ],
})
