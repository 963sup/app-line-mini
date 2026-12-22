/*
# Session identity

## Purpose

Distinguish proof of a live account from permission to project its name or end all sessions.

```ts
sessionIdentity(readDeletedProfile).principal({ uid: 'a' }) // → undefined
sessionIdentity(readLiveProfile).mayRevokeAll({ uid: 'a' }, { uid: 'b' }) // → false
```

## Scope

Provider verification succeeds or supplies no actor. The IAM service must read the profile on every use.

## Laws

### IAM-SESSION-01

Principal and projection require a live account. Projection also needs a name. Global revocation requires two credentials identifying that same live account.

## Authority

[IAM identity](../../../docs/domain/iam.invariants.md#domain-rules) and [session recovery](../../../docs/design/platform/session-recovery.md).

## Invariants

No stale identity on replay and no profile access through conflicting credentials.

## State Transitions

For each profile state check a fresh subject, projection, and matching and mismatched revocation. Repeat after removal.

## Edge Cases

Missing credentials, missing display name, orphaned name on a deleted profile, and same versus foreign account.

## Counterexamples

Cross-account revocation despite a valid local session.

## Known Limitations

The verifier and profile store are simulated. Cookie creation and provider revocation are separate effects.

## Unresolved Design Decisions

No additional access rights follow from a session.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { sessionIdentity } from '../../../src/contexts/governance/application/iam-session-identity.service.ts'

const id = 'IAM-SESSION-01'
const projection = { uid: 'a', displayName: 'Ann', interfaceLocale: 'en' }
const histories = [
  {
    name: 'live',
    profile: { exists: true, displayName: 'Ann', interfaceLocale: 'en' },
    expected: ['a', projection, true],
  },
  { name: 'no name', profile: { exists: true }, expected: ['a', undefined, true] },
  {
    name: 'deleted with stale name',
    profile: { exists: false, displayName: 'Ann' },
    expected: [undefined, undefined, false],
  },
  {
    name: 'nameless tombstone',
    profile: { exists: false },
    expected: [undefined, undefined, false],
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'Session identity requires a live profile, projection needs a name, and global revocation requires matching verified subjects.',
    authority: 'IAM session principal and revocation contract',
    limits: 'Provider verification precedes these decisions.',
  },
  owns: ['src/contexts/governance/application/iam-session-identity.service.ts#sessionIdentity'],
  histories,
  label: (h) => h.name,
  model: (h) => [
    ...h.expected,
    false,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    false,
    ['a', 'a', 'a', 'a', 'a', 'a'],
  ],
  async driver(h, observe) {
    try {
      const reads: Array<string> = []
      let removed = false
      const iam = sessionIdentity((uid) => {
        reads.push(uid)
        return Promise.resolve(removed ? { exists: false } : h.profile)
      })
      const actor = { uid: 'a' }
      const first = [
        await iam.principal(actor),
        await iam.projection(actor),
        await iam.mayRevokeAll(actor, { uid: 'a' }),
        await iam.mayRevokeAll(actor, { uid: 'b' }),
        await iam.principal(null),
        await iam.principal(undefined),
        await iam.projection(undefined),
      ]
      removed = true
      observe('account', [
        ...first,
        await iam.principal(actor),
        await iam.projection(actor),
        await iam.mayRevokeAll(actor, actor),
        reads,
      ])
    } catch {
      observe('account', 'unexpected exception')
    }
  },
  check: (_, trace, expected) =>
    differs('account', id, trace, [{ checkpoint: 'account', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'foreign token revokes account',
      law: id,
      history: { enumerated: 0 },
      corrupt(trace) {
        const copy = structuredClone(trace)
        ;(copy[0].value as Array<unknown>)[3] = true
        return copy
      },
    },
  ],
})
