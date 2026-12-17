import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash, randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import {
  firestoreManualWorkflow,
  readManualWorkflow,
  retryManualWorkflows,
  triggerDueWorkflows,
} from '../../../../../bootstrap/dependencies/repository/firestore/manual-workflow.server.ts'
import { firestoreIssues } from '../../../../../bootstrap/dependencies/repository/firestore/issue.server.ts'
import { repositoryEventSubscribers } from '../../../../../bootstrap/events/repository-event-bus.server.ts'
import { firestoreEventBus } from '../../../../../infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { firestoreVersionControl } from '../../../../../bootstrap/dependencies/repository/firestore/version-control.server.ts'
import {
  firestoreActionRunCount,
  firestoreActionRuns,
} from '../../../../../bootstrap/dependencies/repository/firestore/action-run.server.ts'
import { manageVersionControl } from '../../../application/commands/version-control/manage-version-control.ts'
import {
  executeManualWorkflow,
  manageManualWorkflow,
} from '../../../application/commands/actions/manual-workflow.ts'
import {
  readActionRuns,
  readActionsUsage,
} from '../../../application/queries/actions/read-action-runs.ts'
import { workflowCommandSchema as contract } from '../../../contracts/operations/actions/manual-workflow-schema.ts'
import { contract as runContract } from '../../../contracts/operations/actions/read-action-runs.contract.ts'
import type { WorkflowCommand } from '../../../application/ports/out/actions/manual-workflow.ts'
import type { VersionCommand } from '../../../application/ports/out/version-control/store.ts'

void test('manual inventory workflow retains pinned input, real artifacts, queue cancellation and rerun receipts', async (t) => {
  const db = firestoreTest(t),
    repositoryId = randomUUID(),
    ownerId = 'owner',
    subject = ownerId
  const scope = { repositoryId, ownerId, subject }
  const repo = db.doc('repositories/' + repositoryId)
  await repo.set({
    ownerId,
    name: 'Workflow source',
    nameKey: 'workflow source',
    archived: false,
    directRoles: [{ uid: 'reader', role: 'read' }],
  })
  await db.doc('users/' + subject).set({ displayName: 'Owner' })
  const digest = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
  async function version(input: VersionCommand) {
    return manageVersionControl(
      subject,
      input,
      firestoreVersionControl(db, input, input.requestId),
      { id: randomUUID(), at: Date.now(), fingerprint: digest(input) },
    )
  }
  const initial = await version({ ...scope, requestId: randomUUID(), action: 'initialize' })
  assert.equal(initial.status, 'ok')
  const submitted = await version({
    ...scope,
    requestId: randomUUID(),
    action: 'push',
    branch: 'main',
    expectedHeadCommitId: initial.commitId!,
    message: 'Data',
    resourceId: 'one',
    content: 'abc',
  })
  assert.equal(submitted.status, 'ok')
  const commitId = submitted.commitId!
  type Intent = WorkflowCommand extends infer T
    ? T extends WorkflowCommand
      ? Omit<T, keyof typeof scope | 'requestId'>
      : never
    : never
  const command = (intent: Intent, actor = subject) =>
    ({ ...scope, ...intent, subject: actor, requestId: randomUUID() }) as WorkflowCommand
  async function send(input: WorkflowCommand) {
    const parsed = v.parse(contract.input, input)
    return v.parse(
      contract.output,
      await manageManualWorkflow(
        input.subject,
        parsed,
        firestoreManualWorkflow(db, repositoryId, input.subject, input.requestId),
        {
          id: digest([repositoryId, input.subject, input.requestId]),
          at: Date.now(),
          fingerprint: digest(input),
        },
      ),
    )
  }
  const dispatch = command({ action: 'dispatch', branch: 'main', expectedHeadCommitId: commitId })
  assert.equal((await send({ ...dispatch, subject: 'reader' })).status, 'forbidden')
  const queued = await send(dispatch)
  assert.equal(queued.status, 'ok')
  assert.ok(queued.runId)
  assert.deepEqual(await send(dispatch), queued)
  const runId = queued.runId
  const runRef = repo.collection('actionRuns').doc(runId)
  assert.equal((await runRef.get()).get('conclusion'), null)
  assert.equal((await db.collection('repositoryWorkflowQueue').get()).size, 1)
  const cancel = command({ action: 'cancel', runId, expectedAttempt: 1 })
  assert.equal((await send(cancel)).status, 'ok')
  assert.equal(
    await executeManualWorkflow(scope, runId, firestoreManualWorkflow(db, repositoryId)),
    false,
  )
  assert.equal((await runRef.get()).get('conclusion'), 'cancelled')
  const later = await version({
    ...scope,
    requestId: randomUUID(),
    action: 'push',
    branch: 'main',
    expectedHeadCommitId: commitId,
    message: 'New content',
    resourceId: 'two',
    content: 'new',
  })
  assert.equal(later.status, 'ok')
  const rerun = command({ action: 'rerun', runId, expectedAttempt: 1 })
  assert.equal((await send(rerun)).status, 'ok')
  assert.equal(await retryManualWorkflows(db), 0)
  const run = (await runRef.get()).data()!
  assert.equal(run.conclusion, 'success')
  assert.deepEqual(run.attempts[1].artifact, { commitId, documents: 1, characters: 3 })
  assert.equal(run.attempts[0].conclusion, 'cancelled')
  assert.ok(run.attempts[1].completedAt >= run.attempts[1].startedAt)
  assert.equal((await db.collection('repositoryWorkflowQueue').get()).size, 0)
  const publicResult = v.parse(
    runContract.output,
    await readActionRuns(subject, { ownerId, repositoryId, runId: null }, firestoreActionRuns(db)),
  )
  assert.equal(publicResult.status, 'ok')
  assert.equal(publicResult.runs.length, 1)
  assert.equal(
    (await readActionsUsage(subject, repositoryId, firestoreActionRunCount(db), Date.now())).status,
    'ok',
  )
  assert.equal((await send(command({ action: 'disable' }))).status, 'ok')
  assert.equal((await readManualWorkflow(db, subject, ownerId, repositoryId)).status, 'ok')
  assert.equal(
    (
      await send(
        command({ action: 'dispatch', branch: 'main', expectedHeadCommitId: later.commitId! }),
      )
    ).status,
    'forbidden',
  )
  assert.equal(
    (await send(command({ action: 'rerun', runId, expectedAttempt: 2 }))).status,
    'forbidden',
  )
  assert.equal((await send(command({ action: 'enable' }))).status, 'ok')
  assert.equal((await send(command({ action: 'rerun', runId, expectedAttempt: 2 }))).status, 'ok')
  await repo.update({ archived: true })
  assert.equal(await retryManualWorkflows(db), 0)
  assert.equal((await runRef.get()).get('conclusion'), 'cancelled')
  assert.equal((await send(command({ action: 'enable' }))).status, 'forbidden')
  await repo.update({ archived: false, ownerId: 'new-owner', ownerGeneration: 1 })
  assert.equal(
    (await send(command({ action: 'rerun', runId, expectedAttempt: 3 }))).status,
    'not-found',
  )
})

void test('daily and closure triggers use one current Owner grant and pinned default snapshot', async (t) => {
  const db = firestoreTest(t),
    repositoryId = randomUUID(),
    ownerId = 'owner',
    subject = ownerId
  const scope = { repositoryId, ownerId, subject }
  const repo = db.doc('repositories/' + repositoryId)
  await db.doc('users/' + subject).set({ displayName: 'Owner' })
  await db.doc('users/writer').set({ displayName: 'Writer' })
  await repo.set({
    ownerId,
    name: 'work',
    nameKey: 'work',
    archived: false,
    directRoles: [{ uid: 'writer', role: 'write' }],
  })
  const digest = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
  const init = { ...scope, requestId: randomUUID(), action: 'initialize' } as const
  const initial = await manageVersionControl(
    subject,
    init,
    firestoreVersionControl(db, init, init.requestId),
    { id: randomUUID(), at: Date.now(), fingerprint: digest(init) },
  )
  assert.ok(initial.status === 'ok' && initial.commitId)
  const send = async (input: WorkflowCommand, at = Date.now() - 1000) =>
    manageManualWorkflow(
      input.subject,
      v.parse(contract.input, input),
      firestoreManualWorkflow(db, repositoryId, input.subject, input.requestId),
      {
        id: digest([repositoryId, input.subject, input.requestId]),
        at,
        fingerprint: digest(input),
      },
    )
  const configure = {
    ...scope,
    requestId: randomUUID(),
    action: 'configureTriggers',
    expectedVersion: 0,
    daily: true,
    issueClosed: true,
  } as const
  assert.equal((await send({ ...configure, subject: 'writer' })).status, 'forbidden')
  assert.equal((await send(configure)).status, 'ok')
  assert.equal((await send(configure)).status, 'ok')
  assert.equal((await send({ ...configure, requestId: randomUUID() })).status, 'conflict')
  const settings = await readManualWorkflow(db, subject, ownerId, repositoryId)
  assert.ok(settings.status === 'ok')
  assert.equal(settings.triggers.version, 1)
  const slot = settings.triggers.nextAt
  assert.ok(slot)
  const runs = repo.collection('actionRuns')
  const visible = async () => {
    const result = v.parse(
      runContract.output,
      await readActionRuns(
        subject,
        { ownerId, repositoryId, runId: null },
        firestoreActionRuns(db),
      ),
    )
    assert.ok(result.status === 'ok')
    return result.runs
  }
  assert.equal(await triggerDueWorkflows(db, slot - 1), 0)
  assert.equal((await visible()).length, 0)
  assert.deepEqual(
    await Promise.all([triggerDueWorkflows(db, slot), triggerDueWorkflows(db, slot)]),
    [0, 0],
  )
  const scheduled = (await visible())[0]
  assert.ok('attempts' in scheduled)
  assert.equal(scheduled.trigger.type, 'schedule')
  assert.equal(scheduled.trigger.commitId, initial.commitId)
  assert.equal(scheduled.conclusion, 'success')
  assert.equal(scheduled.trigger.occurredAt, slot)
  assert.deepEqual(scheduled.attempts[0]?.artifact, {
    commitId: initial.commitId,
    documents: 0,
    characters: 0,
  })
  const issues = firestoreIssues(db).commands(
    { id: repositoryId, ownerId, subject: 'writer', ownerVersion: null },
    firestoreEventBus(db, repositoryEventSubscribers),
  )
  const issue = await issues.create(randomUUID(), 'Close me')
  assert.ok(issue)
  assert.ok(await issues.change(issue.id, 1, { action: 'close', reason: 'completed' }))
  const automatic = (await visible()).find((run) => run.trigger.type === 'issue.closed')
  assert.ok(automatic && 'attempts' in automatic)
  assert.equal(automatic.trigger.actorId, subject)
  assert.equal(automatic.trigger.sourceActorId, 'writer')
  assert.equal(automatic.conclusion, 'success')
  assert.equal(await firestoreEventBus(db, repositoryEventSubscribers).retryPending(), 0)
  assert.equal((await visible()).length, 2)
  const disable = { ...scope, requestId: randomUUID(), action: 'disable' } as const
  assert.equal((await send(disable)).status, 'ok')
  assert.equal(await triggerDueWorkflows(db, slot + 86400000), 0)
  const nextIssue = await issues.create(randomUUID(), 'Closed while disabled')
  assert.ok(nextIssue)
  assert.ok(await issues.change(nextIssue.id, 1, { action: 'close', reason: 'completed' }))
  assert.equal((await visible()).length, 2)
  assert.equal((await send({ ...scope, action: 'enable', requestId: randomUUID() })).status, 'ok')
  const current = await readManualWorkflow(db, subject, ownerId, repositoryId)
  assert.ok(current.status === 'ok' && current.triggers.nextAt)
  await repo.update({ ownerId: 'new-owner', ownerGeneration: 1 })
  assert.equal(await triggerDueWorkflows(db, current.triggers.nextAt), 0)
  assert.equal(
    (await runs.get()).docs.filter((doc) => doc.get('workflow') === 'snapshot-inventory').length,
    2,
  )
  assert.equal((await repo.get()).get('snapshotWorkflowTriggers.nextAt'), null)
})
