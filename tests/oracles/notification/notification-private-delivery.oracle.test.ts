/*
# Private delivery consent

## Purpose

Keep permission to notify separate from authentication and endpoint ownership.

```ts
privatePreferenceChange(current, oldObservation) // → previous consent unchanged
selectedActivityDestination(consent, revokedBinding) // → no private destination
```

## Scope

The decision after the user's binding is verified, before transport or persistence.

## Laws

### NOTIFY-CONSENT-01

Only a newer observation can replace the private destination. Exact replay is inert. Delivery requires enabled consent and a matching live generation for a linked channel.

## Authority

[Notification](../../../docs/domain/notification.invariants.md#rules) owns opt-in. Channel supplies the current account link. IAM verifies the principal and binding.

## Invariants

A previous generation cannot supply a current destination. Equal times cannot override a different choice.

## State Transitions

Absent to enabled, repeated, disabled, invalidated by unlink or replacement.

## Edge Cases

Time zero, unsafe time, simultaneous rebind, missing generation, old bot and a different recipient.

## Counterexamples

Re-enable with an older event or deliver through an unrelated chat after unlinking.

## Known Limitations

The table checks immutable decisions. It does not authenticate webhooks or commit writes.

## Unresolved Design Decisions

No cross-device default or new delivery channel is assumed.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  privatePreferenceChange,
  selectedActivityDestination,
} from '../../../src/contexts/communication/domain/notification-subscription-private-delivery.policy.ts'

const id = 'NOTIFY-CONSENT-01'
const direct = { to: 'person', destination: 'source', observedAt: 5, enabled: true }
const remote = { ...direct, channel: 'telegram' as const }
const link = { generation: 'current', changed: 4, chat: 'chat', bot: 'bot' }
const bound = { ...remote, generation: 'current' }
type History = { name: string; expected: unknown } & (
  | { change: Parameters<typeof privatePreferenceChange> }
  | { read: Parameters<typeof selectedActivityDestination> }
)
const histories: Array<History> = [
  { name: 'initial', change: [undefined, direct], expected: { record: direct } },
  { name: 'retry', change: [direct, direct], expected: 'replay' },
  { name: 'earlier', change: [direct, { ...direct, observedAt: 4 }], expected: 'reject' },
  {
    name: 'disable',
    change: [direct, { ...direct, observedAt: 6, enabled: false }],
    expected: { record: { ...direct, observedAt: 6, enabled: false } },
  },
  {
    name: 'time zero',
    change: [undefined, { ...direct, observedAt: 0 }],
    expected: { record: { ...direct, observedAt: 0 } },
  },
  ...[-1, 0.1, Number.MAX_SAFE_INTEGER + 1].flatMap((observedAt): Array<History> => [
    {
      name: 'invalid write ' + observedAt,
      change: [undefined, { ...direct, observedAt }],
      expected: 'reject',
    },
    { name: 'invalid read ' + observedAt, read: [{ ...direct, observedAt }], expected: undefined },
  ]),
  ...[
    { to: 'another' },
    { destination: 'another' },
    { enabled: false },
    { generation: 'g' },
    { channel: 'telegram' as const },
  ].map((patch): History => ({
    name: 'conflict ' + Object.keys(patch)[0],
    change: [{ ...direct, ...patch }, direct],
    expected: 'reject',
  })),
  {
    name: 'stamp generation',
    change: [undefined, { ...remote, generation: 'other' }, link],
    expected: { record: bound },
  },
  { name: 'new link', change: [undefined, remote, link], expected: { record: bound } },
  { name: 'unlinked', change: [undefined, remote], expected: 'reject' },
  {
    name: 'invalid link',
    change: [undefined, remote, { ...link, generation: '' }],
    expected: 'reject',
  },
  { name: 'same time', change: [undefined, remote, { ...link, changed: 5 }], expected: 'reject' },
  {
    name: 'older channel',
    change: [undefined, remote, { ...link, changed: 6 }],
    expected: 'reject',
  },
  { name: 'linked retry', change: [bound, remote, link], expected: 'replay' },
  {
    name: 'generation mismatch',
    change: [{ ...bound, generation: 'past' }, remote, link],
    expected: 'reject',
  },
  { name: 'absent', read: [undefined], expected: undefined },
  { name: 'revoked', read: [{ ...direct, enabled: false }], expected: undefined },
  { name: 'direct delivery', read: [direct], expected: { ...direct, channel: 'line' } },
  { name: 'unlinked read', read: [bound], expected: undefined },
  { name: 'stale generation', read: [bound, { ...link, generation: 'new' }], expected: undefined },
  {
    name: 'empty generation',
    read: [
      { ...remote, generation: '' },
      { ...link, generation: '' },
    ],
    expected: undefined,
  },
  {
    name: 'linked delivery',
    read: [bound, link],
    expected: { channel: 'telegram', to: 'chat', destination: 'bot', observedAt: 5 },
  },
]
oracleProperty<History, unknown>({
  id,
  law: {
    statement: 'Only the latest consent and its current endpoint may select a destination.',
    authority: 'Private activity delivery contract',
    limits: 'Verified binding and channel snapshots',
  },
  owns: [
    'src/contexts/communication/domain/notification-subscription-private-delivery.policy.ts#privatePreferenceChange',
    'src/contexts/communication/domain/notification-subscription-private-delivery.policy.ts#selectedActivityDestination',
    'src/contexts/communication/domain/notification-subscription-private-delivery.policy.ts#validTime',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h],
  driver(h, observe) {
    const input = structuredClone(h)
    let actual: unknown
    try {
      actual =
        'read' in input
          ? selectedActivityDestination(...input.read)
          : privatePreferenceChange(...input.change)
    } catch {
      actual = 'unexpected exception'
    }
    observe('decision', [actual, input])
  },
  check: (_, trace, expected) =>
    differs('decision', id, trace, [{ checkpoint: 'decision', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'duplicate write',
      law: id,
      history: { enumerated: 1 },
      corrupt: () => [{ checkpoint: 'decision', value: [{ record: direct }, histories[1]] }],
    },
    {
      name: 'stale consent replaces current',
      law: id,
      history: { enumerated: 2 },
      corrupt: () => [
        { checkpoint: 'decision', value: [{ record: { ...direct, observedAt: 4 } }, histories[2]] },
      ],
    },
  ],
})
