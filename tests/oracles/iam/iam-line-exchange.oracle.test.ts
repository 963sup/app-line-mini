/*
# LINE credential exchange

## Purpose

Prevent a login from manufacturing an identity or minting a credential for stale evidence.

```ts
exchangeLineLogin('input', undefined, ports) // → no enrollment when verified subject has no binding or referral
```

## Scope

Application exchange after HTTP decoding. Observe the provider calls, binding reads, enrollment and credential issue.

## Laws

### IAM-EXCHANGE-01

Only a verified subject with a registered binding and available token can sign in. Enrollment requires an explicit referral on an unregistered subject and a new binding read.

## Authority

[IAM login contract](../../../docs/domain/iam.invariants.md#ports).

## Invariants

An unverified subject never reaches storage. A conflict never authorizes enrollment.

## State Transitions

Unregistered to enrolled to reread. Conflicting and absent bindings remain denied.

## Edge Cases

A denied token, stale conflict, referral for an already bound subject, and absent referral.

## Counterexamples

A stale enrollment reply mints a token without a binding reread.

## Known Limitations

No provider I/O or persistence. Credential validation and authorization of the bound account are upstream.

## Unresolved Design Decisions

No additional path into account creation is assumed.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { exchangeLineLogin } from '../../../src/contexts/governance/application/iam-exchange-line-credential.command.ts'

const id = 'IAM-EXCHANGE-01'
const live = { state: 'registered', uid: 'account' } as const
const missing = { state: 'unregistered' } as const
const conflict = { state: 'conflict' } as const
const denied = { status: 'forbidden', canRegister: false }
const accepted = { status: 'ok', customToken: 'issued' }
const histories = [
  { name: 'invalid', path: [], expected: [{ status: 'unauthenticated' }, 'verify:input'] },
  {
    name: 'unbound',
    path: [missing],
    expected: [{ status: 'forbidden', canRegister: true }, 'verify:input', 'read:subject'],
  },
  {
    name: 'conflict',
    path: [conflict],
    referral: 'ref',
    expected: [denied, 'verify:input', 'read:subject'],
  },
  {
    name: 'disabled',
    path: [live],
    expected: [denied, 'verify:input', 'read:subject', 'mint:account'],
  },
  {
    name: 'bound',
    path: [live],
    referral: 'ref',
    token: 'issued',
    expected: [accepted, 'verify:input', 'read:subject', 'mint:account'],
  },
  {
    name: 'enroll',
    path: [missing, live],
    referral: 'ref',
    token: 'issued',
    expected: [
      accepted,
      'verify:input',
      'read:subject',
      'enroll:subject:ref',
      'read:subject',
      'mint:account',
    ],
  },
  {
    name: 'conflict after enrollment',
    path: [missing, conflict],
    referral: 'ref',
    token: 'issued',
    expected: [denied, 'verify:input', 'read:subject', 'enroll:subject:ref', 'read:subject'],
  },
  {
    name: 'still unbound',
    path: [missing, missing],
    referral: 'ref',
    token: 'issued',
    expected: [denied, 'verify:input', 'read:subject', 'enroll:subject:ref', 'read:subject'],
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'Only a verified and currently registered LINE subject can exchange a credential. Recheck the binding after explicit enrollment.',
    authority: 'IAM LINE login contract',
    limits: 'Synthetic provider evidence and binding snapshots.',
  },
  owns: [
    'src/contexts/governance/application/iam-exchange-line-credential.command.ts#exchangeLineCredential',
    'src/contexts/governance/application/iam-exchange-line-credential.command.ts#exchangeLineLogin',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => h.expected,
  async driver(h, observe) {
    try {
      const calls: Array<string> = []
      const bindings = [...h.path]
      const response = await exchangeLineLogin('input', h.referral, {
        verify(value) {
          calls.push('verify:' + value)
          return Promise.resolve(h.path.length ? { subject: 'subject' } : null)
        },
        binding(subject) {
          calls.push('read:' + subject)
          return Promise.resolve(bindings.shift() ?? conflict)
        },
        enroll(subject, ref) {
          calls.push('enroll:' + subject + ':' + ref)
          return Promise.resolve('untrusted')
        },
        token(uid) {
          calls.push('mint:' + uid)
          return Promise.resolve(h.token)
        },
      })
      observe('exchange', [response, ...calls])
    } catch {
      observe('exchange', 'unexpected exception')
    }
  },
  check: (_, trace, expected) =>
    differs('exchange', id, trace, [{ checkpoint: 'exchange', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'blind enrollment',
      law: id,
      history: { enumerated: 5 },
      corrupt(trace) {
        const copy = structuredClone(trace)
        ;(copy[0].value as Array<unknown>).splice(4, 1)
        return copy
      },
    },
  ],
})
