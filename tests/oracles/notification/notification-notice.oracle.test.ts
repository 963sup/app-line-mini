/*
# Notice

## Purpose

Protect the notification decision across the ownership transfer.

```ts
isNoticeField('read') // → true
isNoticeField('ownerId') // → false
```

## Scope

isNoticeField on immutable input snapshots.

## Laws

### NTF-01

Only read, done, saved and subscribed are writable notice fields.

## Authority

Notification domain, isNoticeField decision and the Phase 5 transfer register.

## Invariants

Reject the invalid example without changing the supplied facts.

## State Transitions

Compare each decision and its original inputs with the approved table.

## Edge Cases

owner, done, read, saved, subscribed.

## Counterexamples

owner accepted.

## Known Limitations

Caller authentication and storage transactions are checked separately.

## Unresolved Design Decisions

None within this decision.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { isNoticeField } from '../../../src/contexts/communication/domain/notification-inbox-notice-state.vo.ts'

const id = 'NTF-01'
const histories: Array<{
  name: string
  args: Parameters<typeof isNoticeField>
  expected: unknown
}> = [
  { name: 'owner', args: ['owner'], expected: false },
  { name: 'done', args: ['done'], expected: true },
  { name: 'read', args: ['read'], expected: true },
  { name: 'saved', args: ['saved'], expected: true },
  { name: 'subscribed', args: ['subscribed'], expected: true },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Only read, done, saved and subscribed are writable notice fields.',
    authority: 'notification charter',
    limits: 'Pure decision only.',
  },
  owns: ['src/contexts/communication/domain/notification-inbox-notice-state.vo.ts#isNoticeField'],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.args],
  driver(h, observe) {
    const args = structuredClone(h.args)
    let result: unknown
    try {
      result = isNoticeField(...args)
    } catch {
      result = 'unexpected exception'
    }
    observe('result', [result, args])
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'owner accepted',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: [true, histories[0].args] }],
    },
  ],
})
