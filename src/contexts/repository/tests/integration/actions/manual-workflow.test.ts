import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash, randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import {
  firestoreManualWorkflow,
  readManualWorkflow,
  retryManualWorkflows,
} from '../../../../../bootstrap/dependencies/repository/firestore/manual-workflow.server.ts'
import { firestoreVersionControl } from '../../../../../bootstrap/dependencies/repository/firestore/version-control.server.ts'
import {
  firestoreActionRuns,
  countRecentActionRuns,
} from '../../../../../bootstrap/dependencies/repository/firestore/action-run.server.ts'
import { manageVersionControl } from '../../../application/commands/version-control/manage-version-control.ts'
import {
  manageManualWorkflow,
  executeManualWorkflow,
} from '../../../application/commands/actions/manual-workflow.ts'
import { readActionRuns } from '../../../application/queries/actions/read-action-runs.ts'
import { workflowCommandSchema as contract } from '../../../contracts/operations/actions/manual-workflow-schema.ts'
import { contract as runContract } from '../../../contracts/operations/actions/read-action-runs.contract.ts'
import type { WorkflowCommand } from '../../../application/ports/out/actions/manual-workflow.ts'
import type { VersionCommand } from '../../../application/ports/out/version-control/store.ts'

test('manual inventory workflow retains pinned input, real artifacts, queue cancellation and rerun receipts', async (t) => {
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
    (await countRecentActionRuns(db, subject, repositoryId, ['snapshot-inventory'])).status,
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
