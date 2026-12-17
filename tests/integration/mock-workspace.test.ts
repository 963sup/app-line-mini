import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import { manageAccessForActor } from '../../src/bootstrap/operations/repository/access/manage-access.server.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { seedBusinessWorkspace } from '../../mocks/firebase/business-workspace.ts'
import { mockChannelId, workspaceGuest } from '../../mocks/config/mock-values.ts'
import { registeredBindingState } from '../../src/bootstrap/operations/account/line-identity.server.ts'
import { listCollaborativeRepositoriesForActor } from '../../src/bootstrap/operations/account/all/list-global-resources.server.ts'
import {
  listEligibleRepositoryActivities,
  performActivity,
} from '../../src/bootstrap/operations/repository/activity.server.ts'
import { repositoryEventBus } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import { adminFirestore } from '../../src/infrastructure/index.server.ts'
import { firestoreInvitations } from '../../src/bootstrap/dependencies/iam/firestore/invitations.server.ts'
import * as repositoryAccess from '../../src/bootstrap/operations/repository/invitation-access.server.ts'

void test('demo workspace distinguishes directory grants, participation, invitations and replay', async () => {
  const { users, northId: north, southId: south } = await seedBusinessWorkspace()
  assert.deepEqual((await seedBusinessWorkspace()).users, users)
  assert.equal(
    (await registeredBindingState(mockChannelId, workspaceGuest.subject)).state,
    'unregistered',
  )
  const both = [north, south].sort()
  const cases: Array<[keyof typeof users, Array<string>, Array<string>]> = [
    ['owner', both, both],
    ['personal', [users.personal], [users.personal]],
    ['member', [north], [north]],
    ['multi', both, both],
    ['mixed', both, [north]],
    ['writer', [north], []],
    ['admin', [north], []],
    ['summary', [], []],
    ['pending', [], []],
    ['linked', [north], [north]],
  ]
  for (const [key, read, eligible] of cases) {
    const actor = { subject: users[key] }
    const result = await listCollaborativeRepositoriesForActor(actor)
    assert.ok(result.status === 'ok' && result.coverage === 'complete')
    assert.deepEqual(result.items.map((row) => row.ownerId).sort(), read, key + ' collaboration')
    const activities = await listEligibleRepositoryActivities(actor)
    assert.deepEqual(
      activities.repositories.map((row) => row.ownerId).sort(),
      eligible,
      key + ' participation',
    )
    for (const row of result.items.filter((entry) => !eligible.includes(entry.ownerId))) {
      const denied = await performActivity(
        actor,
        {
          action: 'check-in',
          ownerId: row.ownerId,
          repositoryId: row.id,
          expectedOwnerGeneration: 0,
          requestId: crypto.randomUUID(),
        },
        repositoryEventBus(),
      )
      assert.equal(denied.status, 'forbidden', key)
    }
  }
  const inbox = await firestoreInvitations(adminFirestore(), repositoryAccess).query(
    users.pending,
    { view: 'inbox' },
  )
  assert.ok(inbox.status === 'ok')
  assert.equal(inbox.rows.length, 1)
  const repos = firestoreRepositories(adminFirestore())
  const [northRepo] = await repos.list(north, users.member)
  const access = (key: keyof typeof users) => repos.actorAccess(northRepo.id, users[key])
  assert.equal((await access('member'))?.role, 'write')
  assert.equal((await access('linked'))?.role, 'read')
  assert.equal((await access('admin'))?.canManageAccess, true)
  assert.equal((await access('admin'))?.organizationMember, false)
  assert.equal((await access('writer'))?.canManageAccess, false)
  assert.equal((await repos.list(north, users.summary))[0].summaryOnly, true)
  const scope = { ownerId: north, repositoryId: northRepo.id }
  const bus = repositoryEventBus()
  const actor = { subject: users.multi }
  const start = {
    ...scope,
    action: 'check-in',
    requestId: crypto.randomUUID(),
    expectedOwnerGeneration: 0,
  } as const
  for (let i = 0; i < 2; i++) assert.equal((await performActivity(actor, start, bus)).status, 'ok')
  const history = await performActivity(actor, { ...scope, action: 'list' }, bus)
  assert.ok('current' in history && history.current)
  assert.equal(history.sessions.length, 1)
  const [other] = await repos.list(south, users.multi)
  assert.equal(
    (
      await performActivity(
        actor,
        { ...start, ownerId: south, repositoryId: other.id, requestId: crypto.randomUUID() },
        bus,
      )
    ).status,
    'conflict',
  )
  const end = {
    ...start,
    action: 'check-out',
    sessionId: history.current.id,
    requestId: crypto.randomUUID(),
  } as const
  for (let i = 0; i < 2; i++) assert.equal((await performActivity(actor, end, bus)).status, 'ok')
  const change = await manageAccessForActor(
    { subject: users.owner },
    { ...scope, action: 'set-role', uid: users.writer, role: null, version: 4 },
  )
  assert.equal(change.status, 'ok')
  await seedBusinessWorkspace()
  assert.equal(await access('writer'), undefined)
})
