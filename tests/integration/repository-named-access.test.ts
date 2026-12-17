import * as v from 'valibot'
import { manageAccessForActor } from '../../src/bootstrap/operations/repository/access/manage-access.server.ts'
import { contract } from '../../src/contexts/repository/contracts/operations/access/manage-access.contract.ts'
import { firestoreRepositoryAccess } from '../../src/bootstrap/dependencies/repository/firestore/access.server.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { performActivity } from '../../src/bootstrap/operations/repository/activity.server.ts'
import { repositoryEventBus } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import { updateRepositoryMetadata } from '../../src/contexts/repository/contracts/application.ts'
import { repositoryRoles } from '../../src/contexts/iam/contracts/index.ts'
import { effectiveRepositoryPermission } from '../../src/contexts/iam/contracts/application.ts'
import { parseManageAccessInput } from '../../src/contexts/repository/contracts/operations/access/manage-access.input.ts'

void test('Repository assignments and IAM resolve the same five ordered roles', () => {
  assert.deepEqual(repositoryRoles, ['read', 'triage', 'write', 'maintain', 'admin'])
  const intent = {
    ownerId: 'owner',
    repositoryId: 'repo',
    action: 'set-role',
    uid: 'member',
    version: 1,
  }
  for (const role of repositoryRoles) {
    const input = parseManageAccessInput({ ...intent, role })
    assert.ok(input.action === 'set-role' && input.role === role)
    for (const other of repositoryRoles) {
      const permission = effectiveRepositoryPermission(
        { ownerId: 'organization:owner', directRoles: [{ uid: 'member', role: input.role }] },
        'member',
        {
          id: 'organization:owner',
          members: ['member'],
          directOwners: [],
          repositoryBasePermission: other,
        },
      )
      assert.equal(
        permission.role,
        repositoryRoles[Math.max(repositoryRoles.indexOf(role), repositoryRoles.indexOf(other))],
      )
    }
  }
  assert.throws(() => parseManageAccessInput({ ...intent, role: 'owner' }))
})

void test('具名讀者只能發現獲授權的單庫，不取得簽到或庫內容用例共用的存取範圍', async (t) => {
  const db = firestoreTest(t),
    store = firestoreRepositories(db)
  await Promise.all(['owner', 'guest'].map((id) => db.doc('users/' + id).set({ displayName: id })))
  await Promise.all(
    ['a', 'b'].map((id) =>
      db
        .doc('repositories/' + id)
        .set({ ownerId: 'owner', name: id, nameKey: id, archived: false }),
    ),
  )
  const target = { ownerId: 'owner', repositoryId: 'a' }
  const grant = { ...target, action: 'grant-direct' as const, uid: 'guest', version: 0 }
  assert.equal((await store.namedAccess('guest', grant)).status, 'forbidden')
  assert.equal((await store.namedAccess('owner', { ...grant, uid: 'unknown' })).status, 'invalid')
  assert.deepEqual(
    (await Promise.all([store.namedAccess('owner', grant), store.namedAccess('owner', grant)]))
      .map((r) => r.status)
      .sort(),
    ['conflict', 'ok'],
  )
  assert.deepEqual(await store.list('owner', 'guest'), [{ id: 'a', name: 'a', summaryOnly: true }])
  const changeAddress = async (subject: string, expectedOwner: string, address: string | null) =>
    updateRepositoryMetadata(
      expectedOwner,
      await store.actorAccess('a', subject),
      (owner, version) => store.setAddress(owner, 'a', address, version, subject),
    )
  assert.deepEqual(await changeAddress('guest', 'owner', '其他地址'), { status: 'forbidden' })
  assert.deepEqual(await changeAddress('owner', 'guest', '其他地址'), { status: 'forbidden' })
  assert.deepEqual(await changeAddress('owner', 'owner', '臺南市中西區'), { status: 'ok' })
  assert.deepEqual(await store.list('owner', 'guest'), [
    { id: 'a', name: 'a', address: '臺南市中西區', summaryOnly: true },
  ])
  const changeDescription = async (subject: string, description: string | null) =>
    updateRepositoryMetadata('owner', await store.actorAccess('a', subject), (owner, version) =>
      store.setDescription(owner, 'a', description, version, subject),
    )
  assert.deepEqual(await changeDescription('guest', 'Unauthorized'), { status: 'forbidden' })
  assert.equal((await db.doc('repositories/a').get()).get('description'), undefined)
  assert.deepEqual(await changeDescription('owner', 'Approved'), { status: 'ok' })
  assert.equal((await db.doc('repositories/a').get()).get('description'), 'Approved')
  assert.deepEqual(await changeDescription('owner', null), { status: 'ok' })
  assert.equal((await db.doc('repositories/a').get()).get('description'), undefined)
  const beforeArchive = await store.actorAccess('a', 'owner')
  assert.equal(await store.setArchived('owner', 'a', true), true)
  assert.deepEqual(await changeAddress('owner', 'owner', null), { status: 'conflict' })
  assert.deepEqual(
    await updateRepositoryMetadata('owner', beforeArchive, (owner, version) =>
      store.setAddress(owner, 'a', null, version, 'owner'),
    ),
    { status: 'conflict' },
  )
  assert.equal((await db.doc('repositories/a').get()).get('address'), '臺南市中西區')
  assert.equal(await store.readableOwner('a', 'guest'), undefined)
  assert.equal(
    (await store.namedAccess('owner', { ...grant, action: 'revoke-direct', version: 1 })).status,
    'ok',
  )
  assert.deepEqual(await store.list('owner', 'guest'), [])
})

void test('組織基礎與單庫授權獨立生效，移轉清除上一位 Owner 的具名授權', async (t) => {
  const db = firestoreTest(t),
    repos = firestoreRepositories(db)
  const org = 'organization:' + crypto.randomUUID()
  for (const id of ['owner', 'member', 'destination']) await db.doc('users/' + id).set({ name: id })
  await db
    .doc('accounts/' + org)
    .set({ members: ['owner', 'member'], directOwners: ['owner'], version: 1 })
  await db
    .doc('repositories/item')
    .set({ ownerId: org, name: 'Work', nameKey: 'work', archived: false })
  const grant = {
    action: 'grant-direct' as const,
    ownerId: org,
    repositoryId: 'item',
    uid: 'member',
    version: 0,
  }
  await repos.namedAccess('owner', grant)
  const inspection = await repos.namedAccess('owner', { ...grant, action: 'inspect-direct' })
  assert.ok('collaborators' in inspection)
  assert.deepEqual(inspection.collaborators, ['member', 'owner'])
  assert.equal(await repos.readableOwner('item', 'member'), org)
  await repos.namedAccess('owner', { ...grant, action: 'revoke-direct', version: 1 })
  assert.equal((await repos.list(org, 'member')).length, 1)
  await db.doc('accounts/' + org).update({ repositoryBasePermission: 'none' })
  assert.deepEqual(await repos.list(org, 'member'), [])
  await repos.namedAccess('owner', { ...grant, version: 2 })
  assert.equal(
    await repos.transfer(
      {
        subject: 'owner',
        repositoryId: 'item',
        requestId: crypto.randomUUID(),
        sourceOwnerId: org,
        destinationOwnerId: 'destination',
      },
      1,
      null,
    ),
    true,
  )
  assert.deepEqual(await repos.list('destination', 'member'), [])
})

void test('單庫具名讀者從正式 Activity 伺服器入口讀寫皆受原授權限制', async () => {
  const db = adminFirestore()
  const ownerId = 'organization:' + crypto.randomUUID(),
    repositoryId = crypto.randomUUID(),
    subject = crypto.randomUUID(),
    owner = crypto.randomUUID()
  await db
    .collection('accounts')
    .doc(ownerId)
    .set({ version: 1, members: [owner], directOwners: [owner] })
  await db.collection('users').doc(subject).set({ displayName: subject })
  await db
    .collection('repositories')
    .doc(repositoryId)
    .set({ ownerId, name: 'Restricted', nameKey: 'restricted', archived: false })
  const store = firestoreRepositories(db)
  assert.equal(
    (
      await store.namedAccess(owner, {
        ownerId,
        repositoryId,
        action: 'grant-direct',
        version: 0,
        uid: subject,
      })
    ).status,
    'ok',
  )
  assert.equal((await store.list(ownerId, subject))[0].summaryOnly, true)
  assert.equal(
    (
      await performActivity(
        { subject },
        { ownerId, repositoryId, action: 'list' },
        repositoryEventBus(),
      )
    ).status,
    'forbidden',
  )
  assert.equal(
    (
      await performActivity(
        { subject },
        { ownerId, repositoryId, action: 'check-in', requestId: crypto.randomUUID() },
        repositoryEventBus(),
      )
    ).status,
    'forbidden',
  )
})

void test('角色授權區分摘要與協作，依版本更新並保留其他來源', async (t) => {
  const db = firestoreTest(t)
  const repos = firestoreRepositories(db)
  const ownerId = 'organization:role-test'
  const scope = { ownerId, repositoryId: 'r' }
  await Promise.all([
    db.doc('users/guest').set({ displayName: 'guest' }),
    db.doc('accounts/' + ownerId).set({
      members: ['owner', 'member'],
      directOwners: ['owner'],
      version: 1,
      repositoryBasePermission: 'read',
    }),
    db
      .doc('repositories/r')
      .set({ ownerId, name: 'r', nameKey: 'r', directReaders: ['guest'], archived: false }),
  ])
  assert.equal(await repos.actorAccess('r', 'guest'), undefined)
  const grant = {
    ...scope,
    uid: 'guest',
    action: 'set-role' as const,
    role: 'triage' as const,
    version: 0,
  }
  assert.equal((await repos.namedAccess('member', grant)).status, 'forbidden')
  const race = await Promise.all([
    repos.namedAccess('owner', grant),
    repos.namedAccess('owner', { ...grant, role: 'write' }),
  ])
  assert.deepEqual(race.map((r) => r.status).sort(), ['conflict', 'ok'])
  assert.equal((await repos.actorAccess('r', 'guest'))?.canTriage, true)
  const inspection = await repos.namedAccess('owner', { ...scope, action: 'inspect-direct' })
  assert.deepEqual(inspection.outsideCollaborators, ['guest'])
  await repos.namedAccess('owner', { ...grant, role: null, version: 1 })
  assert.equal(await repos.actorAccess('r', 'guest'), undefined)
  assert.equal((await repos.list(ownerId, 'guest'))[0].summaryOnly, true)
  const account = db.doc('accounts/' + ownerId)
  await account.update({
    teams: [{ id: 'team', incarnation: 'new', ownerAccountId: ownerId, members: ['member'] }],
  })
  await db
    .doc('repositories/r')
    .update({ teamReads: [{ id: 'team', incarnation: 'new', role: 'maintain' }] })
  assert.equal((await repos.actorAccess('r', 'member'))?.role, 'maintain')
  await account.update({ teams: [] })
  assert.equal((await repos.actorAccess('r', 'member'))?.role, 'read')
  await account.update({ members: ['owner'] })
  assert.equal(await repos.actorAccess('r', 'member'), undefined)
})

void test('單庫 Admin 可管理該庫團隊角色，組織基礎權限及其他庫仍受原範圍限制', async (t) => {
  const db = firestoreTest(t)
  const org = 'organization:engineering'
  const teamId = org + '/reviewers'
  await db.doc('accounts/' + org).set({
    members: ['owner', 'reviewer'],
    directOwners: ['owner'],
    version: 1,
    repositoryBasePermission: 'none',
    teams: [{ id: teamId, name: 'Reviewers', ownerAccountId: org, members: ['reviewer'] }],
  })
  for (const id of ['first', 'second'])
    await db.doc('repositories/' + id).set({
      name: id,
      ownerId: org,
      archived: false,
      directRoles: id === 'first' ? [{ uid: 'manager', role: 'admin' }] : [],
    })
  const access = firestoreRepositoryAccess(db, 'manager', org)
  assert.equal(await access.inspect(), undefined)
  assert.deepEqual(
    (await access.inspect('first'))?.repositories.map((repo) => repo.id),
    ['first'],
  )
  assert.equal(await access.inspect('second'), undefined)
  assert.equal(await access.setBase(1, 'admin'), false)
  assert.equal(await access.teamRead('second', 1, teamId, 'grant', 'admin', 0), false)
  assert.equal(await access.teamRead('first', 1, teamId, 'grant', 'triage', 0), true)
  const repos = firestoreRepositories(db)
  assert.equal((await repos.actorAccess('first', 'reviewer'))?.role, 'triage')
  assert.equal(await access.teamRead('first', 1, teamId, 'grant', 'write', 0), false)
  assert.equal(await access.teamRead('first', 1, teamId, 'revoke', 'triage', 1), true)
  assert.equal(await repos.actorAccess('first', 'reviewer'), undefined)
})

void test('授權政策相容入口按意圖驗證，撤銷後重讀不再有團隊存取', async () => {
  const db = adminFirestore()
  const organizationId = 'organization:' + crypto.randomUUID()
  const repositoryId = crypto.randomUUID()
  const teamId = organizationId + '/' + crypto.randomUUID()
  const owner = crypto.randomUUID()
  const reviewer = crypto.randomUUID()
  const inherited = crypto.randomUUID()
  const clock = db.doc('workspaceAccessChanges/' + inherited)
  await db
    .collection('accounts')
    .doc(organizationId)
    .set({
      version: 1,
      members: [owner, reviewer, inherited],
      directOwners: [owner],
      repositoryBasePermission: 'none',
      teams: [
        {
          id: organizationId + '/' + crypto.randomUUID(),
          name: 'Child',
          ownerAccountId: organizationId,
          parentTeamId: teamId,
          members: [inherited],
        },
        { id: teamId, name: 'Reviewers', ownerAccountId: organizationId, members: [reviewer] },
      ],
    })
  await db.collection('repositories').doc(repositoryId).set({
    ownerId: organizationId,
    name: 'Restricted',
    archived: false,
  })

  async function execute(subject: string, wireInput: v.InferInput<typeof contract.input>) {
    const input = v.parse(contract.input, wireInput)
    const result = await manageAccessForActor({ subject }, input)
    return v.parse(contract.outputFor(input), result)
  }

  const target = { organizationId, repositoryId, teamId, expectedVersion: 1 }
  assert.deepEqual(await execute(reviewer, { ...target, action: 'grant' }), {
    status: 'forbidden',
  })
  assert.deepEqual(
    await execute(owner, { ...target, action: 'grant', role: 'triage', accessVersion: 0 }),
    { status: 'ok' },
  )
  const repos = firestoreRepositories(db)
  assert.equal((await repos.actorAccess(repositoryId, inherited))?.role, 'triage')
  const granted = (await clock.get()).updateTime
  assert.ok(granted)
  assert.equal((await repos.actorAccess(repositoryId, reviewer))?.role, 'triage')
  assert.deepEqual(await execute(owner, { ...target, action: 'revoke', accessVersion: 0 }), {
    status: 'conflict',
  })
  assert.equal((await repos.actorAccess(repositoryId, reviewer))?.role, 'triage')
  assert.deepEqual(await execute(owner, { ...target, action: 'revoke', accessVersion: 1 }), {
    status: 'ok',
  })
  assert.equal(await repos.actorAccess(repositoryId, reviewer), undefined)
  assert.equal(await repos.actorAccess(repositoryId, inherited), undefined)
  const revoked = (await clock.get()).updateTime
  assert.ok(revoked && !revoked.isEqual(granted))
  const policy = await execute(owner, { action: 'inspect', organizationId, repositoryId })
  assert.ok('repositories' in policy)
  assert.deepEqual(
    policy.repositories.map(({ id, teamIds }) => ({ id, teamIds })),
    [{ id: repositoryId, teamIds: [] }],
  )
  const setBase = {
    action: 'set-base',
    organizationId,
    expectedVersion: 1,
    permission: 'read',
  } as const
  assert.deepEqual(await execute(reviewer, setBase), { status: 'forbidden' })
  assert.deepEqual(await execute(owner, setBase), { status: 'ok' })
  assert.equal((await repos.actorAccess(repositoryId, reviewer))?.role, 'read')
})

void test('personal owners and organization members can check in, external collaborators cannot', async () => {
  const db = adminFirestore()
  const ownerId = 'organization:' + crypto.randomUUID()
  const member = crypto.randomUUID()
  const outsider = crypto.randomUUID()
  const personal = crypto.randomUUID()
  const organization = crypto.randomUUID()
  await db.doc('accounts/' + ownerId).set({ members: [member], directOwners: [member], version: 1 })
  await db.doc('repositories/' + personal).set({
    ownerId: member,
    name: 'Personal',
    nameKey: 'personal',
    archived: false,
    directRoles: [{ uid: outsider, role: 'write' }],
  })
  await db.doc('repositories/' + organization).set({
    ownerId,
    name: 'Organization',
    nameKey: 'organization',
    archived: false,
    directRoles: [{ uid: outsider, role: 'write' }],
  })
  const bus = repositoryEventBus()
  for (const [subject, owner, repositoryId] of [
    [outsider, member, personal],
    [outsider, outsider, personal],
    [outsider, ownerId, organization],
    [member, ownerId, personal],
  ]) {
    for (const action of ['list', 'participation', 'check-in', 'check-out'] as const) {
      const input = {
        ownerId: owner,
        repositoryId,
        action,
        requestId: crypto.randomUUID(),
        sessionId: 'a'.repeat(64),
      }
      assert.equal((await performActivity({ subject }, input, bus)).status, 'forbidden')
    }
    assert.equal(
      (
        await db
          .doc('repositories/' + repositoryId)
          .collection('activityOwners')
          .get()
      ).size,
      0,
    )
    assert.equal(
      (
        await db
          .doc('repositories/' + repositoryId)
          .collection('events')
          .get()
      ).size,
      0,
    )
  }
  const result = await performActivity(
    { subject: member },
    { ownerId, repositoryId: organization, action: 'list' },
    bus,
  )
  assert.ok(result.status === 'ok' && 'sessions' in result)
  assert.deepEqual(result.sessions, [])
  const manager = crypto.randomUUID()
  const owner = db.doc('accounts/' + ownerId)
  await owner.update({ members: [manager, member], directOwners: [manager], version: 2 })
  const scope = { ownerId, repositoryId: organization }
  const checkIn = {
    ...scope,
    action: 'check-in',
    requestId: crypto.randomUUID(),
    expectedOwnerGeneration: 0,
  } as const
  const run = (input: Parameters<typeof performActivity>[1]) =>
    performActivity({ subject: member }, input, bus)
  const own = { ownerId: member, repositoryId: personal }
  const enter = { ...checkIn, ...own, requestId: crypto.randomUUID() }
  assert.equal((await run(enter)).status, 'ok')
  assert.equal((await run(enter)).status, 'ok')
  assert.equal((await run(checkIn)).status, 'conflict')
  const mine = await run({ ...own, action: 'list' })
  assert.ok('current' in mine && mine.current)
  assert.equal(mine.sessions.length, 1)
  assert.equal(mine.canManage, false)
  const leave = {
    ...own,
    action: 'check-out',
    sessionId: mine.current.id,
    requestId: crypto.randomUUID(),
    expectedOwnerGeneration: 0,
  } as const
  assert.equal((await run(leave)).status, 'ok')
  assert.equal((await run(leave)).status, 'ok')
  const history = await run({ ...own, action: 'list' })
  assert.ok('sessions' in history && !history.current)
  assert.equal(history.sessions.length, 1)
  const completed = history.sessions[0]
  assert.equal(completed.id, mine.current.id)
  assert.ok(
    completed.checkedOutAt !== undefined && completed.checkedOutAt >= mine.current.checkedInAt,
  )
  assert.equal(
    (await performActivity({ subject: outsider }, { ...own, action: 'list' }, bus)).status,
    'forbidden',
  )
  assert.equal((await run(checkIn)).status, 'ok')
  const entered = await run({ ...scope, action: 'list' })
  assert.ok('current' in entered && entered.current)
  const sessionId = entered.current.id
  const stored = db.doc(
    'repositories/' +
      organization +
      '/activityOwners/' +
      ownerId +
      '/activitySessions/' +
      sessionId,
  )
  const before = (await stored.get()).data()
  const checkout = {
    ...scope,
    action: 'check-out',
    requestId: crypto.randomUUID(),
    sessionId,
    expectedOwnerGeneration: 0,
  } as const
  await owner.update({ members: [manager], directOwners: [manager], version: 3 })
  for (const input of [checkIn, checkout, { ...scope, action: 'list' as const }])
    assert.equal((await run(input)).status, 'forbidden')
  assert.equal(await firestoreRepositories(db).setArchived(ownerId, organization, true, 3), true)
  assert.deepEqual((await stored.get()).data(), before)
  await owner.update({ members: [manager, member], directOwners: [manager], version: 4 })
  assert.equal((await run(checkout)).status, 'conflict')
  assert.equal(await firestoreRepositories(db).setArchived(ownerId, organization, false, 4), true)
  assert.equal((await run(checkout)).status, 'ok')
  assert.equal(typeof (await stored.get()).get('checkedOutAt'), 'number')
})

void test('an authorized repository detail changes scope across access revisions and return transfers', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreRepositories(db)
  const repo = db.doc('repositories/r')
  await db.doc('users/owner').set({ displayName: 'owner' })
  await repo.set({ ownerId: 'owner', name: 'work', nameKey: 'work', archived: false })
  const read = async () => (await store.list('owner', 'owner', undefined, 'r'))[0]?.viewGeneration
  const initial = await read()
  assert.ok(initial)
  assert.equal(await read(), initial)
  assert.equal((await store.list('owner', 'owner'))[0].viewGeneration, undefined)
  await repo.update({ accessVersion: 1 })
  const modified = await read()
  assert.ok(modified)
  assert.notEqual(modified, initial)
  await repo.update({ ownerId: 'elsewhere', ownerGeneration: 1 })
  assert.equal(await read(), undefined)
  await repo.update({ ownerId: 'owner', ownerGeneration: 2 })
  const returned = await read()
  assert.ok(returned)
  assert.notEqual(returned, modified)
})
