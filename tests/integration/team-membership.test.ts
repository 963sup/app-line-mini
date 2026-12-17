import { readMembers } from '../../src/contexts/iam/contracts/application.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreOwnership } from '../../src/infrastructure/persistence/account/firestore/ownership.server.ts'
import { manageTeams as manage } from '../../src/contexts/account/application/commands/team/manage-teams.ts'
import { changeTeamMembership as membership } from '../../src/contexts/iam/application/commands/membership/change-team-membership.ts'
import { visibleTeams } from '../../src/contexts/account/application/queries/team/visible-teams.ts'
import { mayManageOwners } from '../../src/contexts/relationship/domain/relationship/ownership.ts'
import { canEnterTeam } from '../../src/contexts/relationship/domain/relationship/access-team-entry.ts'
import { firestoreTest } from '../support/firestore.ts'

void test('團隊授權具並行版本控制，移除成員時解除', async (t) => {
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

void test('Team 父子與企業歸附使用當前版本，循環或競爭不得污染組織', async (t) => {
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

void test('企業團隊連結提供組織資格，移除最後來源後拒絕舊版本與新寫入', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreOwnership(db)
  const repos = firestoreRepositories(db)
  const org = 'organization:branch'
  const enterprise = 'enterprise:hq'
  const services = { ...store, mayManage: mayManageOwners }
  const a = enterprise + '/a',
    b = enterprise + '/b'
  const roster = { directOwners: ['owner'], members: ['owner'], version: 1 }
  await db.doc('accounts/' + enterprise).set({
    ...roster,
    members: ['owner', 'staff'],
    teams: [a, b].map((id) => ({ id, name: id, ownerAccountId: enterprise, members: ['staff'] })),
  })
  const branch = db.doc('accounts/' + org)
  await branch.set({ ...roster, enterpriseId: enterprise, repositoryBasePermission: 'maintain' })
  const site = db.doc('repositories/site')
  await site.set({ ownerId: org, name: 'Site' })
  const link = async (action: 'link' | 'unlink', teamId: string) => {
    const expectedVersion = (await store.read(org))!.version
    assert.equal(
      (await manage('owner', { action, accountId: org, teamId, expectedVersion }, services)).status,
      'ok',
    )
  }
  const verify = async (allowed: boolean) => {
    const entries = (await store.memberships('staff')).filter((row) => row.id === org)
    assert.equal(entries.length, Number(allowed))
    const access = await repos.actorAccess('site', 'staff')
    assert.equal(access?.role, allowed ? 'maintain' : undefined)
    assert.ok(!access?.owner)
    assert.deepEqual(
      (await repos.list(org, 'staff')).map((row) => row.id),
      allowed ? ['site'] : [],
    )
    return (await store.read(org))!.version
  }
  await verify(false)
  await link('link', a)
  const version = await verify(true)
  assert.deepEqual((await branch.get()).get('members'), ['owner'])
  assert.ok(await repos.setAddress(org, 'site', 'before', version, 'staff'))
  await link('link', b)
  await verify(true)
  await link('unlink', a)
  const previous = await verify(true)
  const change = (action: 'grant' | 'revoke', expectedVersion: number) =>
    membership(
      'owner',
      { action, expectedVersion, accountId: enterprise, teamId: b, userId: 'staff' },
      store,
    )
  const exhausted = db.doc('accounts/organization:exhausted')
  await exhausted.set({
    ...roster,
    enterpriseId: enterprise,
    linkedTeams: [b],
    version: Number.MAX_SAFE_INTEGER,
  })
  const tracked = [
    db.doc('accounts/' + enterprise),
    branch,
    exhausted,
    db.doc('workspaceAccessChanges/staff'),
  ]
  const stamps = async () => (await db.getAll(...tracked)).map((s) => s.updateTime)
  const before = await stamps()
  assert.equal((await change('revoke', 1)).status, 'conflict')
  assert.deepEqual(await stamps(), before)
  assert.equal(await verify(true), previous)
  await exhausted.update({ version: 1 })
  assert.equal((await change('revoke', 1)).status, 'ok')
  assert.equal((await exhausted.get()).get('version'), 2)
  const current = await verify(false)
  assert.notEqual(previous, current)
  assert.equal(await repos.setAddress(org, 'site', 'stale', previous, 'staff'), false)
  assert.equal(await repos.setAddress(org, 'site', 'forbidden', current, 'staff'), false)
  assert.equal((await site.get()).get('address'), 'before')
  assert.equal((await change('grant', 2)).status, 'ok')
  const restored = await verify(true)
  assert.ok(await store.replace(org, restored, { ...roster, members: ['owner', 'staff'] }))
  await link('unlink', b)
  await verify(true)
  await link('link', b)
  const both = await verify(true)
  assert.ok(await store.replace(org, both, roster))
  const indirect = await verify(true)
  assert.equal(
    (
      await manage(
        'owner',
        { action: 'detach', accountId: org, enterpriseId: enterprise, expectedVersion: indirect },
        services,
      )
    ).status,
    'ok',
  )
  await verify(false)
  assert.deepEqual((await branch.get()).get('linkedTeams'), [])
})

void test('部門歸屬與帳戶快照不符時，目錄與名冊略過該部門，管理命令不得寫入', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreOwnership(db)
  const services = { ...store, mayManage: mayManageOwners }
  const accountId = 'organization:' + crypto.randomUUID()
  const teamId = accountId + '/' + crypto.randomUUID()
  const enterpriseId = 'enterprise:' + crypto.randomUUID()
  const org = db.doc('accounts/' + accountId)
  const enterprise = db.doc('accounts/' + enterpriseId)
  const roster = { members: ['owner', 'member'], directOwners: ['owner'], version: 1 }
  const team = {
    id: teamId,
    name: '異常歸屬',
    ownerAccountId: 'organization:' + crypto.randomUUID(),
    members: ['owner'],
  }
  const original = { ...roster, enterpriseId, teams: [team] }
  await org.set(original)
  const linkedId = enterpriseId + '/' + crypto.randomUUID()
  await enterprise.set({ ...roster, teams: [{ ...team, id: linkedId }] })
  const base = { accountId, expectedVersion: 1 }
  const commands = [
    {
      action: 'create',
      teamId: accountId + '/' + crypto.randomUUID(),
      name: 'Child',
      parentTeamId: teamId,
    },
    { action: 'rename', teamId, name: 'New' },
    { action: 'delete', teamId },
    { action: 'link', teamId: linkedId },
  ] as const
  for (const command of commands) {
    const result = await manage('owner', { ...base, ...command }, services)
    assert.equal(
      result.status,
      command.action === 'rename' || command.action === 'delete' ? 'not-found' : 'invalid',
    )
  }
  for (const action of ['grant', 'revoke'] as const) {
    const userId = action === 'grant' ? 'member' : 'owner'
    assert.equal(
      (await membership('owner', { ...base, action, teamId, userId }, store)).status,
      'invalid',
    )
  }
  assert.deepEqual(await visibleTeams('owner', accountId, store.read, canEnterTeam), [])
  const list = await readMembers('owner', { accountId }, store.read)
  assert.ok(list.status === 'ok')
  assert.deepEqual(list.teams, [])
  assert.equal((await readMembers('owner', { accountId, teamId }, store.read)).status, 'not-found')
  assert.deepEqual((await org.get()).data(), original)
})

void test('changing parent without changing membership signals the descendant only', async (t) => {
  const db = firestoreTest(t),
    store = firestoreOwnership(db)
  const id = 'organization:' + crypto.randomUUID()
  const member = crypto.randomUUID(),
    other = crypto.randomUUID()
  const root = { id: 'root', name: 'Root', ownerAccountId: id, members: [other] }
  const branch = {
    id: 'branch',
    name: 'Branch',
    ownerAccountId: id,
    members: [],
    parentTeamId: root.id,
  }
  const leaf = {
    id: 'leaf',
    name: 'Leaf',
    ownerAccountId: id,
    members: [member],
    parentTeamId: branch.id,
  }
  await db.doc('accounts/' + id).set({
    members: [member, other],
    directOwners: [other],
    version: 1,
    teams: [root, branch, leaf],
  })
  const detached = { id: branch.id, name: branch.name, ownerAccountId: id, members: [] }
  assert.ok(await store.save(id, 1, { teams: [root, detached, leaf] }))
  assert.equal((await db.doc('workspaceAccessChanges/' + member).get()).exists, true)
  assert.equal((await db.doc('workspaceAccessChanges/' + other).get()).exists, false)
})
