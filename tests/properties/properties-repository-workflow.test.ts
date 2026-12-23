import { publicMetrics } from '../../src/contexts/collaboration/domain/repository-actions-public-metrics.service.ts'
import {
  commitToBranch,
  initialVersionState,
} from '../../src/contexts/collaboration/domain/repository-version-state.aggregate.ts'
import {
  executionPolicy,
  queueExecution,
} from '../../src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts'
import type { Execution } from '../../src/contexts/collaboration/domain/repository-actions-execution.aggregate.ts'
import { expect, it } from 'vitest'
import {
  finishRun,
  queueRun,
  retryRun,
  transitionRun,
} from '../../src/contexts/collaboration/domain/repository-actions-manual-workflow.policy.ts'
import {
  deleteActionRun,
  manageManualWorkflow,
  retryManualWorkflows,
  triggerAutomaticWorkflow,
} from '../../src/contexts/collaboration/application/repository-manual-workflow.command.ts'
import type {
  WorkflowStore,
  WorkflowTransaction,
} from '../../src/contexts/collaboration/ports/outbound/repository-manual-workflow.out-port.ts'

const scope = { repositoryId: 'repo', ownerId: 'owner', ownerGeneration: 1 }
const input = {
  ...scope,
  id: 'run',
  runNumber: 7,
  actorId: 'worker',
  at: 1,
  ref: 'main',
  commitId: 'head',
}
function fixture() {
  const initial = queueRun(input)
  const first = initial && finishRun(initial, 1, 2, { conclusion: 'cancelled', log: 'stop' })
  const run = first && retryRun(first, 'other', 3)
  if (!run) throw Error('retry rejected')
  return run
}
function worker() {
  let run = fixture()
  const writes: Array<Parameters<WorkflowTransaction['save']>[0]> = []
  const tx: WorkflowTransaction = {
    access: () =>
      Promise.resolve({
        ...scope,
        canRead: true,
        canWrite: true,
        archived: false,
        enabled: true,
        owner: true,
      }),
    timestamps: () => Promise.resolve({ createdAt: 1, updatedAt: 1 }),
    configuration: () => Promise.resolve(undefined),
    state: () => Promise.resolve(undefined),
    hasRun: async (id) => !!(await tx.run(id)),
    lastRunNumber: () => Promise.resolve(7),
    receipt: () => Promise.resolve(undefined),
    run: () => Promise.resolve(run),
    save(plan) {
      writes.push(plan)
      if (plan.run) run = plan.run
    },
  }
  const store: WorkflowStore = { transact: (work) => work(tx) }
  const deliver = (attempt: number) =>
    retryManualWorkflows(
      () => Promise.resolve([{ repositoryId: 'repo', runId: 'run', attempt }]),
      () => store,
    )
  return { writes, deliver, tx, store }
}
it('deletes only completed runs in a writable current owner generation', async () => {
  const w = worker()
  const remove = () => deleteActionRun('worker', scope, 'run', w.store)
  expect(await remove()).toEqual({ status: 'conflict' })
  const completed = finishRun(fixture(), 2, 4, { conclusion: 'cancelled', log: 'stop' })
  if (!completed) throw Error('missing completion')
  w.tx.run = () => Promise.resolve(completed)
  const access = await w.tx.access('worker')
  if (!access) throw Error('missing access')
  w.tx.access = () => Promise.resolve({ ...access, canWrite: false })
  expect(await remove()).toEqual({ status: 'forbidden' })
  w.tx.access = () => Promise.resolve({ ...access, ownerGeneration: 2 })
  expect(await remove()).toEqual({ status: 'not-found' })
  expect(w.writes).toEqual([])
  w.tx.access = () => Promise.resolve(access)
  expect(await remove()).toEqual({ status: 'ok' })
  expect(w.writes).toEqual([{ deleteRunId: 'run' }])
})
it('never lets a delayed queue item consume a newer retry', async () => {
  const w = worker()
  w.tx.access = () => Promise.reject(Error('stale deliveries must stop before access resolution'))
  expect(await w.deliver(1)).toBe(0)
  expect(w.writes).toEqual([])
})

it('runs a different typed definition without inventory fields and enforces waiting boundaries', () => {
  const def = {
    id: 'review',
    version: 3,
    summary: 'Review complete',
    triggers: ['submit'],
  } as const
  const policy = executionPolicy<string, Execution<string>>(def)
  expect(queueExecution(def, 'schedule', input)).toBeUndefined()
  const queued = queueExecution(def, 'submit', input)
  if (!queued) throw Error('missing review')
  expect(policy.transition(queued, 1, 2, 'waiting')).toBeUndefined()
  const active = policy.transition(queued, 1, 2, 'in_progress')
  const waiting = active && policy.transition(active, 1, 4, 'waiting')
  if (!waiting) throw Error('missing wait')
  const success = { conclusion: 'success', startedAt: 2, artifact: 'approved' } as const
  expect(policy.finishRun(waiting, 1, 5, success)).toBeUndefined()
  expect(policy.transition(waiting, 1, 3, 'in_progress')).toBeUndefined()
  expect(policy.transition(waiting, 2, 5, 'in_progress')).toBeUndefined()
  expect(
    policy.finishRun(waiting, 1, 5, { conclusion: 'cancelled', log: 'stop' })?.conclusion,
  ).toBe('cancelled')
  const resumed = policy.transition(waiting, 1, 5, 'in_progress')
  if (!resumed) throw Error('missing resumption')
  expect(policy.finishRun({ ...resumed, workflowVersion: 4 }, 1, 6, success)).toBeUndefined()
  expect(policy.finishRun(resumed, 1, 6, success)?.attempts[0]).toMatchObject({
    artifact: 'approved',
    log: 'Review complete',
    startedAt: 2,
    completedAt: 6,
  })
})
it('recovers after interruption, commits once and ignores redelivery', async () => {
  const w = worker()
  w.tx.state = () => Promise.reject(Error('interrupted'))
  expect(await w.deliver(2)).toBe(1)
  expect(w.writes[0].run?.attempts.at(-1)?.status).toBe('in_progress')
  expect(w.writes[0].queue).toBeUndefined()
  w.tx.state = () => Promise.resolve(undefined)
  expect(await w.deliver(2)).toBe(0)
  expect(await w.deliver(2)).toBe(0)
  expect(w.writes).toHaveLength(2)
  expect(w.writes[1]).toMatchObject({ queue: 'remove', run: { conclusion: 'failure' } })
})
it('rechecks the requester before reading protected state after a start', async () => {
  const w = worker()
  const access = w.tx.access
  w.tx.access = (id) =>
    id === 'other' && w.writes.length ? Promise.resolve(undefined) : access(id)
  w.tx.state = () => Promise.reject(Error('unauthorized read'))
  expect(await w.deliver(2)).toBe(0)
  expect(w.writes.at(-1)).toMatchObject({ queue: 'remove', run: { conclusion: 'cancelled' } })
})
it('returns the same cancellation receipt, rejects a changed request and fences terminal attempts', async () => {
  const w = worker()
  const active = transitionRun(fixture(), 2, 4, 'in_progress')
  if (!active) throw Error('missing start')
  w.tx.save({ run: active })
  const cancel = (fingerprint: string) =>
    manageManualWorkflow(
      'other',
      {
        action: 'cancel',
        repositoryId: 'repo',
        subject: 'other',
        ownerId: 'owner',
        requestId: 'request',
        runId: 'run',
        expectedAttempt: 2,
      },
      w.store,
      { id: 'request', at: 5, fingerprint },
    )
  w.tx.receipt = () => Promise.resolve(w.writes.at(-1)?.receipt)
  expect(await cancel('one')).toEqual({ status: 'ok', runId: 'run' })
  expect(await cancel('one')).toEqual({ status: 'ok', runId: 'run' })
  expect(await cancel('two')).toEqual({ status: 'conflict' })
  expect(await w.deliver(2)).toBe(0)
  expect(w.writes).toHaveLength(2)
  expect(w.writes[1]).toMatchObject({ queue: 'remove', run: { conclusion: 'cancelled' } })
})
it('counts a waiting attempt separately from the queue', () => {
  const active = transitionRun(fixture(), 2, 4, 'in_progress')
  const waiting = active && transitionRun(active, 2, 5, 'waiting')
  if (!waiting) throw Error('missing wait')
  expect(publicMetrics([waiting], 6, 1, '', 'queued').entries).toHaveLength(0)
  expect(publicMetrics([waiting], 6, 1, '', 'waiting').entries).toHaveLength(1)
})
it.each([
  { type: 'schedule', now: 10 },
  { type: 'issue.closed', now: 10, occurredAt: 9, actorId: 'actor', id: 'event' },
] as const)('commits $type once with the pinned result', (event) => {
  const w = worker()
  const base = initialVersionState('repo', 'worker', 1)
  const head =
    base &&
    commitToBranch(base, 'main', null, null, {
      id: 'head',
      at: 2,
      authorId: 'worker',
      message: 'initial',
    })
  if (head?.status !== 'ok') throw Error('missing head')
  w.tx.state = () => Promise.resolve(head.state)
  w.tx.configuration = () =>
    Promise.resolve(
      w.writes.at(-1)?.configuration ?? {
        ...scope,
        actorId: 'worker',
        version: 1,
        configuredAt: 3,
        daily: true,
        issueClosed: true,
        nextAt: 10,
      },
    )
  w.tx.run = (id) => Promise.resolve(w.writes.find((plan) => plan.run?.trigger.id === id)?.run)
  const trigger = () => triggerAutomaticWorkflow('repo', event, w.store, (key) => key)
  return trigger().then(async (committed) => {
    expect(committed).toBe(true)
    expect(await trigger()).toBe(false)
    expect(w.writes).toHaveLength(1)
    expect(w.writes[0]).toMatchObject({
      newRun: true,
      run: {
        runNumber: 8,
        conclusion: 'success',
        attempts: [{ number: 1, startedAt: 10, completedAt: 10, artifact: { commitId: 'head' } }],
      },
    })
  })
})
it('stops at ten attempts and retains the run identity', () => {
  let run = fixture()
  for (let i = 2; i <= 10; i++) {
    const terminal = finishRun(run, i, 2 * i, { conclusion: 'cancelled', log: 'stop' })
    if (!terminal) throw Error('missing terminal')
    const next = retryRun(terminal, 'other', 2 * i + 1)
    if (i === 10) expect(next).toBeUndefined()
    else {
      if (!next) throw Error('missing next')
      expect(next.runNumber).toBe(7)
      expect(next.attempts.at(-1)?.number).toBe(i + 1)
      run = next
    }
  }
})

it('rejects duplicate jobs, missing dependencies, duplicate steps and cycles before any work', async () => {
  const { executeJobs } =
    await import('../../src/contexts/collaboration/domain/repository-actions-jobs.service.ts')
  const job = { id: 'a', needs: [], steps: [{ id: 'x' }] }
  const b = { ...job, id: 'b', needs: ['c'] }
  for (const graph of [
    [job, job],
    [job, b],
    [{ ...job, steps: [...job.steps, ...job.steps] }],
    [job, b, { ...job, id: 'c', needs: ['b'] }],
  ]) {
    expect(
      executeJobs(graph, 1, () => {
        throw Error('unexpected evaluation')
      }),
    ).toBeUndefined()
  }
})
it('retains failure while running failure and always steps in declaration order', async () => {
  const { executeJobs } =
    await import('../../src/contexts/collaboration/domain/repository-actions-jobs.service.ts')
  const calls: Array<string> = []
  const jobs = executeJobs(
    [
      {
        id: 'a',
        needs: [],
        steps: [
          { id: 'first' },
          { id: 'normal' },
          { id: 'recover', when: 'failure' },
          { id: 'cleanup', when: 'always' },
        ],
      },
    ],
    1,
    (_, step) => {
      calls.push(step)
      return step === 'first' ? undefined : 0
    },
  )
  expect(calls).toEqual(['first', 'recover', 'cleanup'])
  expect(jobs?.[0].conclusion).toBe('failure')
  expect(jobs?.[0].steps.map((s) => s.conclusion)).toEqual([
    'failure',
    'skipped',
    'success',
    'success',
  ])
})
it('retries only failed jobs with trusted prior results and projects the audit trail', async () => {
  const { safeParse } = await import('valibot')
  const { readActionRuns } =
    await import('../../src/contexts/collaboration/application/repository-read-action-runs.query.ts')
  const { checkedRun, runProjection } =
    await import('../../src/contexts/collaboration/contracts/repository-action-run.schema.ts')
  const { readActionRunContract } =
    await import('../../src/contexts/collaboration/contracts/repository-actions-read-action-run.contract.ts')
  const { rerunWorkflowContract } =
    await import('../../src/contexts/collaboration/contracts/repository-actions-rerun-workflow.contract.ts')
  const request = {
    action: 'rerun',
    subject: 'other',
    ownerId: 'owner',
    repositoryId: '616331d4-2df7-41d7-934e-5c64dc59bdb9',
    expectedAttempt: 2,
    requestId: '616331d4-2df7-41d7-934e-5c64dc59bdb8',
    runId: 'a'.repeat(64),
    failed_only: true,
  }
  expect(safeParse(rerunWorkflowContract.input, request).success).toBe(true)
  expect(safeParse(rerunWorkflowContract.input, { ...request, failed_only: 'true' }).success).toBe(
    false,
  )
  const w = worker()
  const base = initialVersionState('repo', 'worker', 1)
  const head =
    base &&
    commitToBranch(
      base,
      'main',
      null,
      { resourceId: 'document', content: 'abc' },
      { id: 'head', at: 2, authorId: 'worker', message: 'initial' },
    )
  if (head?.status !== 'ok') throw Error('missing head')
  w.tx.state = () =>
    Promise.resolve({ ...head.state, commits: [...head.state.commits, ...head.state.commits] })
  expect(await w.deliver(2)).toBe(0)
  const first = w.writes.at(-1)?.run
  if (!first) throw Error('missing failure')
  expect(first.attempts[1].jobs?.map((j) => j.conclusion)).toEqual([
    'failure',
    'success',
    'skipped',
  ])
  const at = first.attempts[1].completedAt!
  const retry = (failed_only: boolean, expectedAttempt: number) =>
    manageManualWorkflow(
      'other',
      {
        action: 'rerun',
        ownerId: 'owner',
        subject: 'other',
        repositoryId: 'repo',
        requestId: 'retry',
        runId: 'run',
        expectedAttempt,
        failed_only,
      },
      w.store,
      { id: 'retry', at: at + expectedAttempt, fingerprint: 'retry' },
    )
  expect(await retry(true, 2)).toEqual({ status: 'ok', runId: 'run' })
  expect(await retry(true, 2)).toEqual({ status: 'conflict' })
  w.tx.state = () => Promise.resolve(head.state)
  expect(await w.deliver(3)).toBe(0)
  const run = w.writes.at(-1)?.run
  if (!run) throw Error('missing retry')
  expect(run.attempts[1]).toEqual(first.attempts[1])
  expect(run.attempts[2].jobs?.map((j) => j.reusedFrom)).toEqual([undefined, 2, undefined])
  expect(run.attempts[2].artifact).toEqual({ commitId: 'head', characters: 3, documents: 1 })
  expect(retryRun(run, 'actor', run.attempts[2].completedAt!, false, true)).toBeUndefined()
  const loaded = await readActionRuns(
    'other',
    { ownerId: 'owner', repositoryId: 'repo', runId: 'run' },
    () => Promise.resolve({ runs: [run], total: 1 }),
  )
  if (loaded.status !== 'ok') throw Error('missing result')
  const { repositoryIdentity, repositoryOwner } =
    await import('../../src/contexts/collaboration/contracts/repository-projection.schema.ts')
  const repository = {
    ...repositoryIdentity(
      'repo',
      repositoryOwner(new Request('https://example.org'), 'owner', 'owner'),
      'repo',
    ),
    fork: false,
    description: null,
    private: true,
  }
  const payload = {
    repository,
    head_repository: repository,
    head_commit: null,
    pull_requests: null,
    ...loaded.runs[0],
    ...runProjection({ owner: 'owner', repo: 'repo' }, run),
  }
  expect(safeParse(checkedRun, { ...payload, status: 'completed' }).success).toBe(true)
  expect(safeParse(readActionRunContract.output, { ...payload, status: 'ok' }).success).toBe(true)
  const copied = structuredClone(payload)
  const reused = copied.attempts[2].jobs?.[1]
  if (!reused) throw Error('missing retained job')
  reused.reusedFrom = 1
  expect(safeParse(checkedRun, { ...copied, status: 'completed' }).success).toBe(false)
})
