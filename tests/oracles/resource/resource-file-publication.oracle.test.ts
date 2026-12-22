/*
# File publication and recovery

## Purpose

Protect retained revision bytes when a publication acknowledgement is lost.

```ts
publishRepositoryFile(intent, unauthorizedPorts) // → no staging
publishFileRevision(stage, commitWithUnknownOutcome, discard) // → does not discard on unconfirmed commit
```

## Scope

Publication attempt, independent source authorization, transaction port and cleanup callback.

## Laws

### RES-PUB-01

Only an authorized attempt may stage. Discard only its own unused object after an acknowledged result. Never delete on an unknown commit.

## Authority

Resource Information file publication, ADR-0011.

## Invariants

Pass the authorized generation and prepared command to the writer. No storage path in the repository reply.

## State Transitions

Read grant, stage once, attempt commit, then keep or discard according to the acknowledgement.

## Edge Cases

Source removed, binding changed, lost acknowledgement, cleanup failure and replay with a different object.

## Counterexamples

The writer commits then throws. Deleting the staged path would break the original reference.

## Known Limitations

The writer must atomically reauthorize. The storage provider must stage into a new path. Emulator tests inspect both.

## Unresolved Design Decisions

Retention of objects whose publication cannot be proven requires a separate reconciliation policy.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  publishFileRevision,
  publishRepositoryFile,
  writeFile,
} from '../../../src/contexts/operations/application/resource-write-file.command.ts'

const id = 'RES-PUB-01'
const file = { path: 'new', name: 'one', size: 1, sha256: 'aaa' }
const target = { ownerId: 'o', ownerVersion: 3, ownerGeneration: 7, canManage: true }
const command = { action: 'create', requestId: 'req', title: 'Proof' } as const
const revise = { action: 'revise', requestId: 'two', fileId: 'f', expectedVersion: 1 } as const
const receipt = { fileId: 'f', revisionId: 'r', version: 1 }
const ok = { status: 'ok', ...receipt }
const access = ['access']
const staged = [...access, 'stage', target]
const sent = [...staged, { ...command, file }]
const cleanup = ['delete', 'new']
type History = { name: string; expected: unknown }
const histories: Array<History> = [
  { name: 'ack lost', expected: [sent, 'unknown'] },
  { name: 'new', expected: [sent, ok] },
  { name: 'replay', expected: [[...sent, cleanup], ok] },
  { name: 'superseded', expected: [[...sent, cleanup], { status: 'conflict' }] },
  { name: 'revise', expected: [[...staged, { ...revise, file }], { ...ok, version: 2 }] },
  { name: 'missing', expected: [access, { status: 'not-found' }] },
  { name: 'denied', expected: [access, { status: 'forbidden' }] },
  { name: 'storage failed', expected: [[...access, 'stage'], 'upload'] },
  { name: 'invalid', expected: [[...staged, cleanup], { status: 'invalid' }] },
  { name: 'cleanup failed', expected: [[...sent, cleanup], 'cleanup'] },
  { name: 'attachment revoked', expected: [['stage', file, cleanup], null] },
  { name: 'write denied', expected: [[], { status: 'forbidden' }] },
]
oracleProperty<History, unknown>({
  id,
  law: {
    statement:
      'Only an authorized attempt may stage. Discard only its own unused object after an acknowledged result. Never delete on an unknown commit.',
    authority: 'Resource Information',
    limits: 'Fresh stage path, transaction writer checks the grant.',
  },
  owns: [
    'src/contexts/operations/application/resource-write-file.command.ts#writeFile',
    'src/contexts/operations/application/resource-write-file.command.ts#publishFileRevision',
    'src/contexts/operations/application/resource-write-file.command.ts#publishRepositoryFile',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => h.expected,
  async driver({ name }, observe) {
    const calls: Array<unknown> = []
    const stage = () => {
      calls.push('stage')
      if (name === 'storage failed') return Promise.reject(new Error('upload'))
      return Promise.resolve(file)
    }
    const discard = (path: string) => {
      calls.push(['delete', path])
      if (name === 'cleanup failed') return Promise.reject(new Error('cleanup'))
      return Promise.resolve()
    }
    try {
      let result
      if (name === 'attachment revoked') {
        result = await publishFileRevision(
          stage,
          (value) => {
            calls.push(value)
            return Promise.resolve(undefined)
          },
          discard,
        )
      } else if (name === 'write denied') {
        result = await writeFile({ ...command, file }, false, (value) => {
          calls.push(value)
          return Promise.resolve(undefined)
        })
      } else {
        const intent =
          name === 'revise' ? revise : { ...command, title: name === 'invalid' ? ' ' : ' Proof ' }
        result = await publishRepositoryFile(intent, {
          access: () => {
            calls.push('access')
            return Promise.resolve(
              name === 'missing' ? undefined : { ...target, canManage: name !== 'denied' },
            )
          },
          stage,
          discard,
          writer: (scope) => {
            calls.push(scope)
            return (value) => {
              calls.push(value)
              if (name === 'ack lost') return Promise.reject(new Error('unknown'))
              if (name === 'superseded' || name === 'cleanup failed')
                return Promise.resolve(undefined)
              return Promise.resolve({
                ...receipt,
                version: name === 'revise' ? 2 : 1,
                path: name === 'replay' ? 'old' : 'new',
              })
            }
          },
        })
      }
      observe('attempt', [calls, result ?? null])
    } catch (error) {
      observe('attempt', [calls, error instanceof Error ? error.message : 'unexpected'])
    }
  },
  check: (_, trace, expected) =>
    differs('attempt', id, trace, [{ checkpoint: 'attempt', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'deleted after timeout',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'attempt', value: [[...sent, cleanup], 'unknown'] }],
    },
  ],
})
