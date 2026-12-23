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

### REPO-ACTIONS-03

Reject malformed graphs and forged step outcomes before work or reuse. Retained jobs keep their actual attempt of origin.

### REPO-ACTIONS-04

Only a valid pinned run may advance monotonically. Completion preserves timing, job results, artifact and retry provenance.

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
import * as jobs from '../../../src/contexts/collaboration/domain/repository-actions-jobs.service.ts'
import * as execution from '../../../src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts'
import { executeJobs } from '../../../src/contexts/collaboration/domain/repository-actions-jobs.service.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { snapshotDefinition } from '../../../src/contexts/collaboration/domain/repository-actions-automations.service.ts'
import {
  executionPolicy,
  queueExecution,
} from '../../../src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts'
import type { Execution } from '../../../src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts'
import type {
  Job,
  JobResult,
} from '../../../src/contexts/collaboration/domain/repository-actions-jobs.service.ts'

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
    try {
      const { finishRun, retryRun } = executionPolicy<unknown, Execution<unknown>>(
        snapshotDefinition,
      )
      const run = queueExecution(snapshotDefinition, 'workflow_dispatch', {
        runNumber: 12,
        actorId: 'user',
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
    } catch (error) {
      observe('unexpected exception', String(error))
    }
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
    try {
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
    } catch (error) {
      observe('unexpected exception', String(error))
    }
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

const unitJob = { id: 'a', needs: [], steps: [{ id: 's' }] }
const okJob: JobResult = {
  id: 'a',
  number: 1,
  needs: [],
  conclusion: 'success',
  steps: [{ id: 's', number: 1, output: 0, conclusion: 'success' }],
}
const badJob: JobResult = {
  ...okJob,
  conclusion: 'failure',
  steps: [{ id: 's', number: 1, conclusion: 'failure' }],
}
const independent: JobResult = { ...okJob, id: 'b', number: 2 }
const retainedJob = { ...independent, reusedFrom: 1 }
const failureAttempt = { jobs: [badJob, independent], conclusion: 'failure' }
const retryAttempt = { failedOnly: true, conclusion: 'success', jobs: [okJob, retainedJob] }

oracleProperty<number, unknown>({
  id: 'REPO-ACTIONS-03',
  law: {
    statement:
      'Reject malformed graphs and forged step outcomes before work or reuse. Retained jobs keep their actual attempt of origin.',
    authority: 'repository-actions-jobs.service public contract',
    limits: 'Pure inputs and returned values, without storage.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-actions-jobs.service.ts#unique',
    'src/contexts/collaboration/domain/repository-actions-jobs.service.ts#order',
    'src/contexts/collaboration/domain/repository-actions-jobs.service.ts#eligible',
    'src/contexts/collaboration/domain/repository-actions-jobs.service.ts#evaluate',
    'src/contexts/collaboration/domain/repository-actions-jobs.service.ts#structured',
    'src/contexts/collaboration/domain/repository-actions-jobs.service.ts#consistent',
    'src/contexts/collaboration/domain/repository-actions-jobs.service.ts#executeJobs',
    'src/contexts/collaboration/domain/repository-actions-jobs.service.ts#validJobHistory',
  ],
  histories: [0],
  label: () => 'boundary matrix',
  model: () => [
    Array(12).fill(undefined),
    0,
    [okJob],
    [badJob],
    [badJob],
    [badJob],
    failureAttempt.jobs,
    retryAttempt.jobs,
    [true, true, true, true, false, false, false, false, false, false, false, false, false],
    Array(19).fill(false),
    [false, false, false, false],
    ['a:s:0', 'b:s:1'],
    [1, 1],
    ['skipped', 'skipped'],
    [{ id: 's', number: 1, conclusion: 'skipped' }],
  ],
  driver(_history, observe) {
    try {
      const api = jobs

      const graph = [unitJob, { ...unitJob, id: 'b' }]
      const one = [unitJob]
      const run = api.executeJobs
      let invoked = 0
      const count = () => ++invoked
      const invalid: Array<Array<Job>> = [
        [],
        [unitJob, unitJob],
        [{ ...unitJob, id: ' ' }],
        [{ ...unitJob, steps: [] }],
        [{ ...unitJob, steps: [{ id: 'x' }, { id: 'x' }] }],
        [{ ...unitJob, needs: ['x'] }],
        [{ ...unitJob, needs: ['a'] }],
        [unitJob, { ...unitJob, id: 'b', needs: ['a', 'a'] }],
      ]
      const rejected = [
        ...invalid.map((g) => run(g, 1, count)),
        run(one, 0, count),
        run(one, 1.5, count),
        run(one, 1, count, [badJob]),
        run(one, 2, count, [okJob]),
      ]
      const calls: Array<string> = []
      const first = run(graph, 1, (job, step, done) => {
        calls.push(job + ':' + step + ':' + done.size)
        return job === 'a' ? undefined : 0
      })
      const check = api.validJobHistory
      const valid = (results: Array<JobResult>) =>
        check(one, [{ jobs: results, conclusion: 'success' }])
      const step = okJob.steps[0]
      const altered: Array<unknown> = [
        null,
        [null],
        [undefined],
        [{ ...okJob, needs: null }],
        [{ ...okJob, steps: null }],
        [{ ...okJob, steps: [null] }],
        [],
        [{ ...okJob, id: 'z' }],
        [{ ...okJob, number: 0 }],
        [{ ...okJob, conclusion: 'failure' }],
        [{ ...okJob, needs: ['x'] }],
        [{ ...okJob, steps: [] }],
        [{ ...okJob, steps: [{ ...step, id: 'z' }] }],
        [{ ...okJob, steps: [{ ...step, number: 2 }] }],
        [{ ...okJob, steps: [{ ...step, output: -1 }] }],
        [{ ...okJob, steps: [{ ...step, conclusion: 'failure' }] }],
        [{ ...okJob, reusedFrom: 1 }],
        [{ ...okJob, reusedFrom: 0 }],
        [{ ...okJob, reusedFrom: 0.5 }],
      ]
      const replay = (value: number) =>
        run(graph, 3, () => 0, [badJob, { ...independent, reusedFrom: value }])
      observe('matrix', [
        rejected,
        invoked,
        run(one, 1, () => 0),
        run(one, 1, () => -1),
        run(one, 1, () => 0.5),
        run(one, 1, () => undefined),
        first,
        run(graph, 2, () => 0, failureAttempt.jobs),
        [
          check(graph, [failureAttempt, retryAttempt]),
          check(graph, [failureAttempt, { failedOnly: true }]),
          check(graph, [failureAttempt, { failedOnly: true, conclusion: 'cancelled' }]),
          check(one, [{}]),
          check([], []),
          check(graph, [retryAttempt]),
          check(graph, [failureAttempt, { failedOnly: true, conclusion: 'success' }]),
          check(graph, [failureAttempt, { ...retryAttempt, jobs: [okJob, independent] }]),
          check(graph, [failureAttempt, { ...retryAttempt, failedOnly: false }]),
          check(one, [{ jobs: [badJob], conclusion: 'success' }]),
          check(one, [{ jobs: [okJob], conclusion: 'cancelled' }]),
          check(one, [
            { jobs: [badJob], conclusion: 'failure' },
            { jobs: [okJob], conclusion: 'success' },
            { failedOnly: true },
          ]),
          check(one, [{ jobs: [okJob], conclusion: 'failure' }]),
        ],
        altered.map((value) => valid(value as Array<JobResult>)),
        [
          !!replay(0),
          !!replay(2),
          !!replay(1.5),
          !!run(one, 3, () => 0, [{ ...badJob, reusedFrom: 1 }]),
        ],
        calls,
        [replay(1)?.[1].reusedFrom, run(graph, 2, () => 0, failureAttempt.jobs)?.[1].reusedFrom],
        ...(() => {
          const skipped = run(
            [
              { ...unitJob, when: 'failure' },
              { ...unitJob, id: 'child', needs: ['a'] },
            ],
            1,
            () => 0,
          )
          return [skipped?.map((j) => j.conclusion), skipped?.[1].steps]
        })(),
      ])
    } catch (error) {
      observe('unexpected exception', String(error))
    }
  },
  check: (_, trace, expected) =>
    differs('matrix', 'REPO-ACTIONS-03', trace, [{ checkpoint: 'matrix', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'lost decisions',
      law: 'REPO-ACTIONS-03',
      history: { enumerated: 0 },
      corrupt: () => [],
    },
  ],
})

const definition = { id: 'w', version: 1, summary: 'done', triggers: ['manual'] }
const queuedAttempt = { number: 1, actorId: 'a', queuedAt: 1, status: 'queued' } as const
const queued = {
  workflow: 'w',
  workflowVersion: 1,
  runNumber: 1,
  attempts: [queuedAttempt],
  conclusion: null,
} as const
const started = { ...queuedAttempt, status: 'in_progress', startedAt: 2, changedAt: 2 } as const
const running = { ...queued, attempts: [started] }
const waiting = { ...running, attempts: [{ ...started, status: 'waiting', changedAt: 3 }] } as const
const completed = {
  ...started,
  status: 'completed',
  completedAt: 4,
  conclusion: 'failure',
  log: 'bad',
  jobs: [badJob],
} as const
const failedRun = { ...queued, attempts: [completed], conclusion: 'failure' } as const
const retry = {
  number: 2,
  actorId: 'b',
  queuedAt: 4,
  status: 'queued',
  debugLogging: true,
  failedOnly: true,
} as const
const retried = { ...queued, attempts: [completed, retry] }
const activeRetry = { ...retry, status: 'in_progress', startedAt: 5, changedAt: 5 } as const
const retrying = { ...queued, attempts: [completed, activeRetry] }
const success = { conclusion: 'success', startedAt: 2, artifact: 42 } as const
const failure = { conclusion: 'failure', log: 'bad' } as const
const cancel = { conclusion: 'cancelled', log: 'stop' } as const

oracleProperty<number, unknown>({
  id: 'REPO-ACTIONS-04',
  law: {
    statement:
      'Only a valid pinned run may advance monotonically. Completion preserves timing, job results, artifact and retry provenance.',
    authority: 'repository-actions-execution.aggregate public contract',
    limits: 'Pure inputs and returned values, without storage.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts#queueExecution',
    'src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts#accepts',
    'src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts#transition',
    'src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts#retryRun',
    'src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts#finishRun',
    'src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts#executionPolicy',
  ],
  histories: [0],
  label: () => 'boundary matrix',
  model: () => [
    queued,
    Array(11).fill(undefined),
    running,
    waiting,
    { ...running, attempts: [{ ...started, changedAt: 3 }] },
    retrying,
    Array(13).fill(undefined),
    failedRun,
    retried,
    {
      ...queued,
      attempts: [completed, { number: 2, actorId: 'b', queuedAt: 5, status: 'queued' }],
    },
    Array(10).fill(undefined),
    {
      ...queued,
      attempts: [
        completed,
        {
          ...activeRetry,
          status: 'completed',
          conclusion: 'success',
          completedAt: 6,
          log: 'done\nAttempt 2, queued 1 ms, processing 1 ms',
          artifact: 42,
          jobs: [okJob],
        },
      ],
      conclusion: 'success',
    },
    {
      ...queued,
      attempts: [
        {
          ...queuedAttempt,
          status: 'completed',
          completedAt: 1,
          conclusion: 'cancelled',
          log: 'stop',
        },
      ],
      conclusion: 'cancelled',
    },
    {
      ...queued,
      attempts: [
        { ...started, status: 'completed', completedAt: 2, conclusion: 'failure', log: 'bad' },
      ],
      conclusion: 'failure',
    },
    {
      ...queued,
      attempts: [
        {
          ...queuedAttempt,
          status: 'completed',
          completedAt: 3,
          startedAt: 2,
          conclusion: 'failure',
          log: 'bad',
        },
      ],
      conclusion: 'failure',
    },
    Array(20).fill(undefined),
  ],
  driver(_history, observe) {
    try {
      const api = execution

      const input = { runNumber: 1, actorId: 'a', at: 1 }
      const queue = api.queueExecution
      const {
        transition: t,
        retryRun: r,
        finishRun: f,
      } = api.executionPolicy<number, Execution<number>>(definition)
      const guarded = api.executionPolicy<number, Execution<number>>({
        ...definition,
        jobs: [unitJob],
      })
      const future = Number.MAX_SAFE_INTEGER
      const start = 'in_progress'
      const wait = 'waiting'
      const wrong = { ...queued, workflow: 'x' }
      const old = { ...queued, workflowVersion: 2 }
      const broken = { ...queued, attempts: [] }
      const exhausted = {
        ...failedRun,
        attempts: Array.from({ length: 10 }, (_, i) => ({
          ...completed,
          number: i + 1,
          queuedAt: 4,
          startedAt: 4,
          changedAt: 4,
        })),
      }
      const badHistory = { ...failedRun, attempts: [{ ...completed, jobs: [okJob] }] }
      observe('matrix', [
        queue(definition, 'manual', input),
        [
          queue(definition, 'other', input),
          queue({ ...definition, id: '' }, 'manual', input),
          queue({ ...definition, version: 0 }, 'manual', input),
          queue({ ...definition, version: 1.1 }, 'manual', input),
          ...[
            { actorId: '' },
            { runNumber: 0 },
            { runNumber: -1 },
            { runNumber: undefined },
            { runNumber: 1.5 },
            { at: 1.1 },
            { at: future },
          ].map((patch) => queue(definition, 'manual', { ...input, ...patch })),
        ],
        t(queued, 1, 2, start),
        t(running, 1, 3, wait),
        t(waiting, 1, 3, start),
        t(retried, 2, 5, start),
        [
          t(broken, 1, 2, start),
          t(wrong, 1, 2, start),
          t(old, 1, 2, start),
          t(queued, 2, 2, start),
          t(queued, 1, future, start),
          t(queued, 1, 1.1, start),
          t(queued, 1, 0, start),
          t(waiting, 1, 2, start),
          t(queued, 1, 1, wait),
          t(running, 1, 2, start),
          t(failedRun, 1, 4, start),
          t({ ...running, attempts: [{ ...started, changedAt: undefined }] }, 1, 1, wait),
          guarded.transition(badHistory, 1, 4, start),
        ],
        guarded.finishRun(running, 1, 4, { ...failure, jobs: [badJob] }),
        guarded.retryRun(failedRun, 'b', 4, true, true),
        r(failedRun, 'b', 5),
        [
          r(wrong, 'b', 2),
          r(queued, 'b', 2),
          r(exhausted, 'b', 4),
          r(failedRun, 'b', 3),
          r(failedRun, 'b', 4.1),
          r(failedRun, 'b', future),
          r(badHistory, 'b', 4, false, true),
          r({ ...failedRun, attempts: [{ ...completed, jobs: undefined }] }, 'b', 4, false, true),
          r(
            {
              ...failedRun,
              attempts: [{ ...completed, conclusion: 'cancelled' }],
              conclusion: 'cancelled',
            },
            'b',
            4,
            false,
            true,
          ),
          guarded.retryRun(badHistory, 'b', 4),
        ],
        guarded.finishRun(retrying, 2, 6, { ...success, startedAt: 5, jobs: [okJob] }),
        f(queued, 1, 1, cancel),
        f(running, 1, 2, failure),
        f(queued, 1, 3, { ...failure, startedAt: 2 }),
        [
          f(wrong, 1, 2, cancel),
          f(failedRun, 1, 5, cancel),
          f(queued, 1, 2, { ...failure, jobs: [badJob] }),
          f(running, 1, 3, { ...success, jobs: [] }),
          f(running, 1, 3, { ...cancel, jobs: [okJob] }),
          f(running, 1, 3, { ...success, jobs: [badJob] }),
          f(running, 1, 3, { ...failure, jobs: [okJob] }),
          f(waiting, 1, 4, failure),
          f(queued, 1, 3, success),
          f(running, 1, 3, { ...success, startedAt: 3 }),
          f(waiting, 1, 2, cancel),
          f(running, 2, 3, cancel),
          f(running, 1, 2.1, cancel),
          f(queued, 1, future, cancel),
          f(queued, 1, 0, cancel),
          f(queued, 1, 3, { ...failure, startedAt: 0 }),
          f(queued, 1, 3, { ...failure, startedAt: 2.1 }),
          f(queued, 1, 3, { ...failure, startedAt: 4 }),
          guarded.finishRun(running, 1, 3, { ...success, jobs: [independent] }),
          f(broken, 1, 3, cancel),
        ],
      ])
    } catch (error) {
      observe('unexpected exception', String(error))
    }
  },
  check: (_, trace, expected) =>
    differs('matrix', 'REPO-ACTIONS-04', trace, [{ checkpoint: 'matrix', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'lost decisions',
      law: 'REPO-ACTIONS-04',
      history: { enumerated: 0 },
      corrupt: () => [],
    },
  ],
})
