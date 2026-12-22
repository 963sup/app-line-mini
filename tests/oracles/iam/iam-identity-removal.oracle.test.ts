/*
# Account removal and deferred identity delivery

## Purpose

An external deletion failure must never undo an accepted account removal.

```ts
stageProfileRemoval(ports) // → no removal writes when a live membership exists
deliverIdentityDeletion('d', delivery) // → external failure remains recoverable
```

## Scope

The IAM removal command, staged writes, claimed delivery attempt, completion, reporting and retry.

## Laws

### IAM-DELETE-01

Live membership, ownership, missing account or unresolved cleanup bars every removal write. Accepted removal stages all cleanup and delivery together. External failures remain recoverable after commit.

## Authority

[IAM account removal contract](../../../docs/domain/iam.invariants.md#ports).

## Invariants

Only a claimed attempt can remove the identity or finalize its own receipt. A failed delivery is reported and counted.

## State Transitions

Blocked, staged, committed, claimed and delivered or rescheduled. A claim failure cannot report successful delivery.

## Edge Cases

No claim, attempt zero, failed provider, one failed retry among three jobs.

## Counterexamples

Returning a failed account removal after a committed deletion with a failed external call.

## Known Limitations

Synthetic transaction and delivery ports. No proof of a durable commit, lease isolation or remote provider effect.

## Unresolved Design Decisions

The persistence layer determines the schedule and claims.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  deliverIdentityDeletion,
  removeProfileWithIdentity,
  retryIdentityDeletionJobs,
  stageProfileRemoval,
} from '../../../src/contexts/governance/application/iam-delete-firebase-identity.command.ts'
import type { IdentityDeletionDelivery } from '../../../src/contexts/governance/ports/outbound/iam-delete-firebase-identity.out-port.ts'

const id = 'IAM-DELETE-01'
const histories = [
  'missing',
  'membership',
  'project',
  'repository',
  'references',
  'idle',
  'complete',
  'failure',
  'lost claim',
]
const blocked = new Set(['missing', 'membership', 'project', 'repository', 'references'])
const effects: Record<string, Array<string>> = {
  idle: [],
  complete: ['delete:u', 'complete:u:0'],
  failure: ['delete:u', 'retry:u:0', 'report:provider'],
  'lost claim': ['report:claim'],
}
oracleProperty<string, unknown>({
  id,
  law: {
    statement:
      'An unblocked removal commits all cleanup and queues delivery before provider work. Failed identity delivery cannot roll back removal and remains reportable on retry.',
    authority: 'IAM removal and delivery contract',
    limits: 'Synthetic scope and queue.',
  },
  owns: [
    'src/contexts/governance/application/iam-delete-firebase-identity.command.ts#stageProfileRemoval',
    'src/contexts/governance/application/iam-delete-firebase-identity.command.ts#removeProfileWithIdentity',
    'src/contexts/governance/application/iam-delete-firebase-identity.command.ts#deliverIdentityDeletion',
    'src/contexts/governance/application/iam-delete-firebase-identity.command.ts#processDeletion',
    'src/contexts/governance/application/iam-delete-firebase-identity.command.ts#retryIdentityDeletionJobs',
  ],
  histories,
  label: (h) => h,
  model(h) {
    const stage = blocked.has(h)
      ? [false]
      : [
          true,
          'remove:binding',
          'references',
          'threads',
          'enqueue',
          'commit:u',
          'claim:u',
          ...effects[h],
        ]
    const retry = [
      'claim:a',
      'claim:b',
      'claim:c',
      'delete:a',
      'delete:b',
      'delete:c',
      'complete:b:7',
      'complete:c:7',
      'retry:a:7',
      'report:provider',
    ].sort()
    return [stage, !blocked.has(h), 1, retry, { status: 'idle' }, { status: 'complete' }]
  },
  async driver(h, observe) {
    try {
      const log: Array<string> = []
      const delivery: IdentityDeletionDelivery = {
        claim(uid) {
          log.push('claim:' + uid)
          if (uid !== 'u') return Promise.resolve(7)
          if (h === 'lost claim') return Promise.reject('claim')
          return Promise.resolve(h === 'idle' ? undefined : 0)
        },
        deleteIdentity(uid) {
          log.push('delete:' + uid)
          if (uid === 'a' || (uid === 'u' && h === 'failure')) return Promise.reject('provider')
          return Promise.resolve()
        },
        retry(uid, attempt) {
          log.push('retry:' + uid + ':' + attempt)
          return Promise.resolve()
        },
        complete(uid, attempt) {
          log.push('complete:' + uid + ':' + attempt)
          return Promise.resolve()
        },
      }
      const report = (error: unknown) => {
        log.push('report:' + String(error))
      }
      let staged: boolean | undefined
      const removed = await removeProfileWithIdentity(
        'u',
        async (uid) => {
          const ok = await stageProfileRemoval({
            profile: () => Promise.resolve(h === 'missing' ? undefined : { bindingId: 'binding' }),
            hasMembership: () => Promise.resolve(h === 'membership'),
            hasOwnedProjects: () => Promise.resolve(h === 'project'),
            hasOwnedRepositories: () => Promise.resolve(h === 'repository'),
            prepareRemoval: (binding) =>
              Promise.resolve(() => {
                log.push('remove:' + binding)
              }),
            prepareRepositoryAccountRemoval: () =>
              Promise.resolve(
                h === 'references'
                  ? undefined
                  : {
                      apply() {
                        log.push('references')
                      },
                    },
              ),
            prepareThreadRemoval: () =>
              Promise.resolve(() => {
                log.push('threads')
              }),
            enqueueDeletion() {
              log.push('enqueue')
            },
          })
          staged = ok
          if (ok) log.push('commit:' + uid)
          return ok
        },
        delivery,
        report,
      )
      const stage = [removed, ...log.splice(0)]
      const failures = await retryIdentityDeletionJobs(
        () => Promise.resolve(['a', 'b', 'c']),
        delivery,
        report,
      )
      const retries = log.splice(0).sort()
      const idle = await deliverIdentityDeletion('d', {
        ...delivery,
        claim: () => Promise.resolve(undefined),
      })
      const complete = await deliverIdentityDeletion('d', delivery)
      observe('deletion', [stage, staged, failures, retries, idle, complete])
    } catch {
      observe('deletion', 'unexpected exception')
    }
  },
  check: (_, trace, expected) =>
    differs('deletion', id, trace, [{ checkpoint: 'deletion', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'provider failure hides commit',
      law: id,
      history: { enumerated: 7 },
      corrupt(trace) {
        const copy = structuredClone(trace)
        ;(copy[0].value as Array<Array<unknown>>)[0][0] = false
        return copy
      },
    },
  ],
})
