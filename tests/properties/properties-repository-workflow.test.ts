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
    configuration: () => Promise.resolve(undefined),
    state: () => Promise.resolve(undefined),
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
