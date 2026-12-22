/*
# Repository workflow execution

## Purpose

Protect a pinned attempt from replay and inconsistent completion.

```ts
finishRun(input, staleAttempt, 12, cancel) // → stale attempt cannot complete run
executeJobs(graph, 2, executeStep, first) // → retries descendants of failed job and retains independent successes
```

## Scope

Repository execution decisions on immutable run histories.

## Laws

### REPO-ACTIONS-01

A stale worker or an invalid history cannot complete an attempt.

### REPO-ACTIONS-02

A failed job blocks normal dependants. A retry repeats its descendants and retains independent successes.

## Authority

Repository Actions cancellation, retry and monotonic execution requirements.

## Invariants

Only the current attempt can change. Its start cannot precede its queue time.

## State Transitions

Queue, cancel, retry and reject a stale completion.

## Edge Cases

Equal timestamps, stale attempt and contradictory timing.

## Counterexamples

A queued attempt already has a start but cancellation overwrites its state.

## Known Limitations

Firestore contention is outside the pure decision.

## Unresolved Design Decisions

None for these transitions.
*/
import { executeJobs } from '../../../src/contexts/collaboration/domain/repository-actions-jobs.service.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  finishRun,
  queueRun,
  retryRun,
} from '../../../src/contexts/collaboration/domain/repository-actions-manual-workflow.policy.ts'

const id = 'REPO-ACTIONS-01'
const histories = [
  { name: 'queued with start', attempt: 2, started: true, expected: null },
  { name: 'stale', attempt: 1, started: false, expected: null },
  { name: 'current', attempt: 2, started: false, expected: 'cancelled' },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Only the current consistent attempt can be cancelled.',
    authority: 'Repository Actions',
    limits: 'Pure run transitions.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts#executionPolicy',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => h.expected,
  driver(h, observe) {
    const run = queueRun({
      id: 'a',
      runNumber: 12,
      repositoryId: 'repo',
      ownerId: 'owner',
      ownerGeneration: 1,
      actorId: 'user',
      ref: 'main',
      commitId: 'head',
      at: 10,
    })
    const cancel = { conclusion: 'cancelled', log: 'stop' } as const
    const first = run && finishRun(run, 1, 11, cancel)
    const second = first && retryRun(first, 'actor', 12)
    if (!second) throw Error('missing retry')
    const input = h.started
      ? { ...second, attempts: [second.attempts[0], { ...second.attempts[1], startedAt: 11 }] }
      : second
    observe('result', finishRun(input, h.attempt, 12, cancel)?.conclusion ?? null)
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'invalid cancellation',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: 'cancelled' }],
    },
  ],
})

const jobsLaw = 'REPO-ACTIONS-02'
const cases = [
  {
    name: 'normal',
    fail: false,
    retry: false,
    expected: ['check', 'save', 'count', 'publish', 'audit'],
  },
  { name: 'failure', fail: true, retry: false, expected: ['check', 'count', 'notify', 'audit'] },
  { name: 'retry', fail: true, retry: true, expected: ['check', 'save', 'publish', 'audit'] },
]
oracleProperty<(typeof cases)[number], unknown>({
  id: jobsLaw,
  law: {
    statement: 'Run eligible steps in dependency order and replay only the affected subgraph.',
    authority: 'Repository Actions partial retry',
    limits: 'Trusted synchronous steps on the same version.',
  },
  owns: ['src/contexts/collaboration/domain/repository-actions-jobs.service.ts#executeJobs'],
  histories: cases,
  label: (h) => h.name,
  model: (h) => h.expected,
  driver(h, observe) {
    const calls: Array<string> = []
    const graph = [
      { id: 'publish', needs: ['verify', 'count'], steps: [{ id: 'publish' }] },
      { id: 'verify', needs: [], steps: [{ id: 'check' }, { id: 'save' }] },
      { id: 'count', needs: [], steps: [{ id: 'count' }] },
      { id: 'notify', needs: ['verify'], when: 'failure', steps: [{ id: 'notify' }] },
      { id: 'audit', needs: ['publish'], when: 'always', steps: [{ id: 'audit' }] },
    ] as const
    const first = executeJobs(graph, 1, (_, step) => {
      calls.push(step)
      return h.fail && step === 'check' ? undefined : 1
    })
    if (h.retry) {
      calls.length = 0
      if (!first) throw Error('missing first attempt')
      executeJobs(
        graph,
        2,
        (_, step) => {
          calls.push(step)
          return 1
        },
        first,
      )
    }
    observe('calls', calls)
  },
  check: (_, trace, expected) =>
    differs('calls', jobsLaw, trace, [{ checkpoint: 'calls', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'independent job repeated',
      law: jobsLaw,
      history: { enumerated: 2 },
      corrupt: () => [
        { checkpoint: 'calls', value: ['check', 'save', 'count', 'publish', 'audit'] },
      ],
    },
  ],
})
