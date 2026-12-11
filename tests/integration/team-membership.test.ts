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
  const revoke = { ...grant, action: 'revoke' as const, expectedVersion: 4 }
  const revocations = await Promise.all(
    [first, second].map((store) => membership('owner', revoke, store)),
  )
  assert.deepEqual(revocations.map((r) => r.status).sort(), ['conflict', 'ok'])
  assert.deepEqual(await directory(), [])
  assert.equal((await membership('owner', { ...grant, expectedVersion: 5 }, first)).status, 'ok')
  assert.ok(await first.replace(accountId, 6, { members: owners, directOwners: owners }))
  assert.ok(await second.replace(accountId, 7, { members, directOwners: owners }))
  assert.deepEqual(await directory(), [])
})

test('Team 父子與企業歸附使用當前版本，循環或競爭不得污染組織', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'owner' })
  const store = firestoreOwnership(db)
  const org = 'organization:' + crypto.randomUUID(),
    other = 'organization:' + crypto.randomUUID(),
    enterprise = 'enterprise:' + crypto.randomUUID()
  await store.create(org, 'owner')
  await store.create(other, 'owner')
  assert.ok(await store.createEnterprise(enterprise, 'owner', 'Enterprise', other, 1))
  const services = { ...store, mayManage: mayManageOwners }
  const parent = org + '/' + crypto.randomUUID(),
    child = org + '/' + crypto.randomUUID()
  assert.equal(
    (
      await manage(
        'owner',
        { action: 'create', accountId: org, teamId: parent, name: 'Parent', expectedVersion: 1 },
        services,
      )
    ).status,
    'ok',
  )
  assert.equal(
    (
      await manage(
        'owner',
        { action: 'create', accountId: org, teamId: child, name: 'Child', expectedVersion: 2 },
        services,
      )
    ).status,
    'ok',
  )
  const reparent = {
    action: 'set-parent',
    accountId: org,
    teamId: child,
    parentTeamId: parent,
    expectedVersion: 3,
  } as const
  assert.deepEqual(
    (await Promise.all([manage('owner', reparent, services), manage('owner', reparent, services)]))
      .map((r) => r.status)
      .sort(),
    ['conflict', 'ok'],
  )
  const before = await store.read(org)
  assert.equal(
    (
      await manage(
        'owner',
        { ...reparent, teamId: parent, parentTeamId: child, expectedVersion: 4 },
        services,
      )
    ).status,
    'invalid',
  )
  assert.deepEqual(await store.read(org), before)
  assert.equal(before?.teams?.find((x) => x.id === child)?.parentTeamId, parent)
  assert.equal(
    (await manage('owner', { ...reparent, parentTeamId: null, expectedVersion: 4 }, services))
      .status,
    'ok',
  )
  assert.equal((await store.read(org))?.teams?.find((x) => x.id === child)?.parentTeamId, undefined)
  const affiliate = {
    action: 'affiliate',
    accountId: org,
    enterpriseId: enterprise,
    expectedVersion: 5,
  } as const
  const outcomes = await Promise.all([
    manage('owner', affiliate, services),
    manage('owner', affiliate, services),
  ])
  assert.deepEqual(outcomes.map((r) => r.status).sort(), ['conflict', 'ok'])
  assert.equal((await store.read(org))?.enterpriseId, enterprise)
  assert.equal((await store.read(org))?.version, 6)
})
