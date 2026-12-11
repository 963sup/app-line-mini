import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreOwnership } from '../../src/infrastructure/persistence/account/firestore/ownership.server.ts'
import { manageTeams as manage } from '../../src/contexts/account/application/commands/team/manage-teams.ts'
import { changeTeamMembership as membership } from '../../src/contexts/iam/application/commands/membership/change-team-membership.ts'
import { visibleTeams } from '../../src/contexts/account/application/queries/team/visible-teams.ts'
import { mayManageOwners } from '../../src/contexts/iam/domain/authorization/effective-owner.ts'
import { canEnterTeam } from '../../src/contexts/iam/domain/authorization/can-enter-team.ts'
import { firestoreTest } from '../support/firestore.ts'

test('團隊授權具並行版本控制，移除成員時解除', async (t) => {
  const db = firestoreTest(t)
  await Promise.all(
    ['owner', 'member'].map((id) => db.collection('users').doc(id).set({ displayName: id })),
  )
  const first = firestoreOwnership(db)
  const second = firestoreOwnership(db)
  const accountId = 'organization:' + crypto.randomUUID()
  const teamId = accountId + '/' + crypto.randomUUID()
  await first.create(accountId, 'owner')
  const create = { action: 'create', accountId, expectedVersion: 1, teamId, name: '研發' } as const
  const competing = await Promise.all(
    [first, second].map((store) =>
      manage('owner', create, { ...store, mayManage: mayManageOwners }),
    ),
  )
  assert.deepEqual(competing.map((x) => x.status).sort(), ['conflict', 'ok'])
  const owners = ['owner']
  const members = ['owner', 'member']
  assert.ok(await first.replace(accountId, 2, { members, directOwners: owners }))
  const grant = {
    accountId,
    expectedVersion: 3,
    action: 'grant',
    teamId,
    userId: 'member',
  } as const
  assert.equal((await membership('member', grant, second)).status, 'forbidden')
  const grants = await Promise.all(
    [first, second].map((store) => membership('owner', grant, store)),
  )
  assert.deepEqual(grants.map((x) => x.status).sort(), ['conflict', 'ok'])
  const directory = () => visibleTeams('member', accountId, first.read, canEnterTeam)
  assert.equal((await directory())[0]?.id, teamId)
  assert.ok(await first.replace(accountId, 4, { members: owners, directOwners: owners }))
  assert.ok(await second.replace(accountId, 5, { members, directOwners: owners }))
  assert.deepEqual(await directory(), [])
})
