import assert from 'node:assert/strict'
import test from 'node:test'
import { readActionRuns } from '../../../application/queries/actions/read-action-runs.ts'
import * as v from 'valibot'
import { repositoryEventSubscribers } from '../../../../../bootstrap/events/repository-event-bus.server.ts'
import { contract } from '../../../contracts/operations/actions/read-action-runs.contract.ts'
import {
  collaborationRoutes,
  internalClosureWorkflow,
  matchesSnapshotTrigger,
  repositoryAutomations,
  repositorySubscriptions,
  snapshotTriggers,
  snapshotWorkflow,
} from '../../../domain/actions/automations.ts'
import {
  findWorkflow,
  issueClosureRun,
  repositoryWorkflows,
  visibleWorkflowIds,
} from '../../../domain/actions/workflows.ts'

void test('內部結案收據不能被選取，也不能通過公開 Run 輸出驗證', async () => {
  const receipt = issueClosureRun({
    type: 'issue.closed',
    id: 'event',
    occurredAt: 1,
    version: 1,
    repositoryId: 'repo',
    issueId: 'issue',
    number: 1,
    actorId: 'actor',
    reason: 'completed',
  })
  const scope = { ownerId: 'owner', repositoryId: 'repo' }
  for (const workflow of [receipt.workflow, 'snapshot-inventory']) {
    const load = () => Promise.resolve([{ ...receipt, workflow }])
    assert.deepEqual(await readActionRuns('viewer', { ...scope, runId: null }, load), {
      status: 'ok',
      runs: [],
    })
    assert.deepEqual(await readActionRuns('viewer', { ...scope, runId: 'receipt' }, load), {
      status: 'not-found',
    })
  }
  assert.equal(receipt.workflow, 'record-issue-closure')
  assert.deepEqual(visibleWorkflowIds(repositoryWorkflows), ['snapshot-inventory'])
  for (const key of [
    receipt.workflow,
    '',
    'constructor',
    ...repositoryAutomations.map((item) => item.id),
  ]) {
    assert.equal(findWorkflow(key), undefined)
    assert.deepEqual(visibleWorkflowIds(repositoryWorkflows, key), [])
  }
  assert.equal(v.safeParse(contract.output, { status: 'ok', runs: [receipt] }).success, false)
})

void test('每個來源訂閱僅接線一次，協作分頁與內部投遞觀測保持獨立', () => {
  const routes = repositoryEventSubscribers
    .map(({ type, name }) => [type, name])
    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0))
  assert.equal(new Set(routes.map(([, name]) => name)).size, 23)
  assert.deepEqual(
    routes,
    [...Object.values(repositorySubscriptions), ...collaborationRoutes]
      .map(({ type, name }) => [type, name])
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
  )
  assert.deepEqual(
    repositoryEventSubscribers
      .filter((s) => s.page)
      .map((s) => s.type)
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    repositoryAutomations
      .filter((a) => ['issue', 'discussion', 'pull'].includes(a.id))
      .flatMap((a) => [...a.triggers])
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
  )
  assert.deepEqual(
    repositoryEventSubscribers.filter((s) => s.recordAttempt).map((s) => s.name),
    ['repository-actions'],
  )
  assert.deepEqual(
    routes.filter(([type]) => type === 'issue.closed').map(([, name]) => name),
    [
      'account-achievements',
      'line-group-notification',
      'notification-collaboration-issue.closed',
      'repository-actions',
      'repository-snapshot-trigger',
    ],
  )
})

void test('識別公開快照 Run 必須同時核對 Workflow 與觸發方式', () => {
  assert.deepEqual(snapshotTriggers, ['workflow_dispatch', 'schedule', 'issue.closed'])
  for (const type of snapshotTriggers) {
    assert.equal(matchesSnapshotTrigger(snapshotWorkflow, type), true)
    assert.equal(matchesSnapshotTrigger(internalClosureWorkflow, type), false)
  }
  for (const type of ['issue.created', 'constructor', '', null, undefined])
    assert.equal(matchesSnapshotTrigger(snapshotWorkflow, type), false)
  assert.equal(matchesSnapshotTrigger(undefined, 'issue.closed'), false)
})
