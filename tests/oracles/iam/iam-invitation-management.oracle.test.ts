/*
# IAM invitation management

## Purpose

Verify the transaction requests made before invitation redemption.

```ts
changeAccessInvitation('alice', command, current, 1, ports) // → no receipt or access publication when authority has been lost
```

## Scope

Send, create-link and revoke with synthetic authority and recipient records.

## Laws

### IAM-MGT-01

Only an authorized, valid transition records a receipt and publishes its access changes.
Matching retries have no effects. No management action grants access.

## Authority

[IAM model](../../../docs/domain/iam.model.md#model) and the existing
[command contract](../../../src/contexts/governance/application/iam-access-invitation.command.ts).
The table characterizes current behavior without adding policy.

## Invariants

A retry cannot replace another target or role. Never persist an undefined role field.

## State Transitions

Creation records pending or failed. Revocation changes pending to revoked.

## Edge Cases

Archived repositories, stale attempts, absent users and expired links.

## Counterexamples

A duplicate write on replay or a notification to an unregistered recipient violates the trace.

## Known Limitations

Checks requested effects, not durable commits or concurrent execution.

## Unresolved Design Decisions

No claim about future retry policies.
*/
import { permitsDirectRole } from '../../../src/contexts/collaboration/domain/repository-grants.policy.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { changeAccessInvitation } from '../../../src/contexts/governance/application/iam-access-invitation.command.ts'
import type { AccessInvitation } from '../../../src/contexts/governance/domain/iam-invitation.aggregate.ts'
import type { InvitationCommand } from '../../../src/contexts/governance/ports/inbound/iam-invitations.in-port.ts'

const ownerId = 'organization:org'
const target = { ownerId, repositoryId: 'repo' }
const attempt = 'second'
const send = { action: 'send', target, attempt, uid: 'bob' } as const
const link = { action: 'create-link', target, attempt, token: 't'.repeat(40) } as const
const revoke = { action: 'revoke', id: 'a'.repeat(64), attempt } as const
const named: AccessInvitation = {
  ...target,
  attempt,
  uid: 'bob',
  inviter: 'alice',
  ownerGeneration: 7,
  state: 'pending',
  createdAt: 1,
  updatedAt: 1,
  expiresAt: 604800001,
}
const linked: AccessInvitation = { ...named, uid: '', viaLink: true }
const prior: AccessInvitation = { ...named, attempt: 'first', state: 'revoked' }
const personal = { ...target, ownerId: 'alice' }
type Scenario = {
  command: InvitationCommand
  status: 'ok' | 'conflict' | 'forbidden' | 'invalid'
  current?: AccessInvitation
  write?: AccessInvitation
  condition?: 'lost' | 'archive' | 'missing' | 'used'
}
const cases: Array<Scenario> = [
  { command: link, status: 'ok', write: linked },
  { command: link, current: linked, status: 'ok' },
  ...[
    { viaLink: undefined },
    { attempt: 'first' },
    { inviter: 'eve' },
    { repositoryId: 'other' },
    { ownerId: 'other' },
    { expiresAt: 1 },
  ].map((change) => ({
    command: link,
    current: { ...linked, ...change },
    status: 'conflict' as const,
  })),
  { command: { ...link, target: { ownerId, repositoryId: '' } }, status: 'forbidden' },
  { command: send, status: 'ok', write: named },
  { command: { ...send, role: 'read' }, status: 'ok', write: { ...named, role: 'read' } },
  {
    command: { ...send, target: personal, role: 'write' },
    status: 'ok',
    write: { ...named, ...personal, role: 'write' },
  },
  { command: { ...send, target: personal, role: 'read' }, status: 'invalid' },
  { command: { ...send, target: { ownerId }, role: 'write' }, status: 'invalid' },
  { command: { ...send, uid: ownerId }, status: 'forbidden' },
  { command: send, current: named, status: 'ok' },
  { command: { ...send, role: 'read' }, current: named, status: 'conflict' },
  { command: send, current: prior, status: 'conflict' },
  {
    command: { ...send, previous: 'first' },
    current: { ...prior, state: 'pending' },
    status: 'conflict',
  },
  { command: { ...send, previous: 'first' }, current: prior, status: 'ok', write: named },
  { command: send, condition: 'used', status: 'conflict' },
  {
    command: send,
    condition: 'missing',
    status: 'ok',
    write: { ...named, state: 'failed', reason: 'recipient-unregistered' },
  },
  { command: revoke, current: named, condition: 'lost', status: 'forbidden' },
  { command: revoke, current: named, status: 'ok', write: { ...named, state: 'revoked' } },
]
for (const command of [send, link])
  for (const condition of ['lost', 'archive'] as const)
    cases.push({ command, condition, status: 'forbidden' })

type Trace = Array<{ checkpoint: string; value: unknown }>
oracleProperty<Scenario, Trace>({
  id: 'IAM-MGT-01',
  law: {
    statement: 'Only valid invitation transitions write and notify, without granting access.',
    authority: 'IAM model and InvitationTransaction',
    limits: 'Synthetic serial commands.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-grants.policy.ts#permitsDirectRole',
    'src/contexts/governance/application/iam-access-invitation.command.ts#changeAccessInvitation',
  ],
  histories: { enumerated: cases, states: ['send', 'create-link', 'revoke'] },
  reached: (h) => [h.command.action],
  model: ({ status, write, current, command }) => {
    const effects: Array<unknown> = []
    if (write) {
      effects.push(
        [write, command.action === 'send' ? (current ?? null) : null, Object.hasOwn(write, 'role')],
        write.ownerId,
      )
      if (write.state !== 'failed' && write.uid) effects.push(write.uid)
    }
    return [{ checkpoint: 'decision', value: { result: { status }, effects } }]
  },
  driver: async ({ command, current, condition }, observe) => {
    const effects: Array<unknown> = []
    try {
      const result = await changeAccessInvitation('alice', command, current, 1, {
        permitsDirectRole,
        inspect: () =>
          Promise.resolve(
            condition === 'lost'
              ? { status: 'forbidden' }
              : { status: 'ok', version: 4, ownerGeneration: 7, archived: condition === 'archive' },
          ),
        ownership: (id) =>
          Promise.resolve({ id, version: 4, members: ['alice'], directOwners: ['alice'] }),
        userExists: () => Promise.resolve(condition !== 'missing'),
        usedAttempt: () => Promise.resolve(condition === 'used'),
        record(value, previous) {
          effects.push([value, previous ?? null, Object.hasOwn(value, 'role')])
        },
        publishAccessChange(id) {
          effects.push(id)
        },
        joinAccount() {
          throw Error('unexpected account grant')
        },
        acceptRepository() {
          throw Error('unexpected repository grant')
        },
      })
      observe('decision', { result, effects })
    } catch (error) {
      observe('decision', { error: String(error) })
    }
  },
  check: (_, trace, expected) => differs('decision', 'IAM-MGT-01', trace, expected) ?? pass,
  calibrations: [
    {
      name: 'missing receipt',
      law: 'IAM-MGT-01',
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'decision', value: { result: { status: 'ok' }, effects: [] } }],
    },
  ],
})
