import { test } from 'node:test'
import assert from 'node:assert/strict'
import '../../../mocks/firebase/firebase-require-emulators.mock.ts'
import { adminFirestore } from '../../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  changeUsernameForActor,
  listAddressesForActor,
  manageOwnersForActor,
  readManagedUsername,
  resolveUsernameForActor,
} from '../../../src/bootstrap/operations/account/account-public.server.ts'
import { createRepository } from '../../../src/bootstrap/operations/repository/repository-public.server.ts'

await test('Organization Login is atomic, unique and current for every repository creation', async (t) => {
  const db = adminFirestore()
  t.after(() => db.terminate())
  const subject = 'owner-' + crypto.randomUUID()
  const actor = { subject }
  const org = () => 'organization:' + crypto.randomUUID()
  const create = (accountId: string, name: string) =>
    manageOwnersForActor(actor, { action: 'create', accountId, name })
  const accounts = db.collection('accounts')
  const names = db.collection('accountUsernames')
  await db
    .collection('users')
    .doc(subject)
    .create({ displayName: 'Owner', username: { name: 'occupied', version: 1 } })
  await names.doc('occupied').create({ kind: 'User', id: subject })
  const login = async (id: string) => {
    const target = { kind: 'Organization' as const, id }
    const record = await accounts.doc(id).get()
    const current = record.get('username')
    assert.ok(current, 'organization committed without login')
    assert.equal(current.version, 1)
    assert.match(current.name, /^[a-z0-9]+(-[a-z0-9]+)*$/)
    assert.ok(current.name.length <= 39)
    assert.deepEqual((await names.doc(current.name).get()).data(), target)
    assert.deepEqual(await listAddressesForActor(actor, { subject, targets: [target] }), {
      status: 'ok',
      addresses: [{ username: current.name, slug: null }],
    })
    assert.deepEqual(await resolveUsernameForActor(actor, { subject, username: current.name }), {
      status: 'current',
      target,
      username: current.name,
    })
    return String(current.name)
  }
  const a = org(),
    b = org()
  const results = await Promise.all([
    create(a, 'Acme Labs'),
    create(b, 'ACME LABS'),
    create(a, 'Acme Labs'),
  ])
  assert.deepEqual(
    results.map((x) => x.status),
    ['ok', 'ok', 'ok'],
  )
  const first = await login(a),
    second = await login(b)
  assert.notEqual(first, second)
  assert.ok([first, second].includes('acme-labs'))
  assert.equal((await create(a, 'Different')).status, 'conflict')
  for (const name of ['研發部', 'API', 'Occupied']) {
    const id = org()
    assert.equal((await create(id, name)).status, 'ok')
    assert.ok(!['api', 'occupied'].includes(await login(id)))
  }
  const blocked = org()
  const token = blocked.slice('organization:'.length).replaceAll('-', '')
  for (const suffix of [token.slice(0, 12), token])
    await names.doc('org-' + suffix).create({ kind: 'User', id: subject })
  assert.equal((await create(blocked, '研發')).status, 'conflict')
  assert.equal((await accounts.doc(blocked).get()).exists, false)
  assert.equal((await db.collection('accountCreationReceipts').doc(blocked).get()).exists, false)
  const parent = 'enterprise:' + crypto.randomUUID()
  assert.equal(
    (
      await manageOwnersForActor(actor, {
        action: 'create',
        accountId: parent,
        name: 'Group',
        organizationId: a,
      })
    ).status,
    'ok',
  )
  assert.equal((await accounts.doc(parent).get()).get('username'), undefined)
  const child = org()
  assert.equal(
    (
      await manageOwnersForActor(actor, {
        action: 'create-in-enterprise',
        enterpriseId: parent,
        accountId: child,
        name: 'Child',
      })
    ).status,
    'ok',
  )
  assert.equal(await login(child), 'child')
  const repo = { name: 'audit', ownerId: b, requestId: crypto.randomUUID() }
  const result = await createRepository(actor, repo)
  assert.equal(result.status, 'ok')
  assert.equal(result.repository.creationLogin, second)
  assert.equal(
    (
      await changeUsernameForActor(actor, {
        subject,
        target: { kind: 'Organization', id: b },
        username: 'renamed-org',
        expectedVersion: 1,
        requestId: crypto.randomUUID(),
      })
    ).status,
    'ok',
  )
  assert.equal((await create(b, 'ACME LABS')).status, 'ok')
  const replay = await createRepository(actor, repo, 'renamed-org')
  assert.equal(replay.status, 'ok')
  assert.equal(replay.repository.id, result.repository.id)
  assert.equal(replay.repository.creationLogin, 'renamed-org')
  const next = { ...repo, name: 'next', requestId: crypto.randomUUID() }
  assert.equal((await createRepository(actor, next, second)).status, 'conflict')
  const inspect = () =>
    readManagedUsername(actor, { subject, target: { kind: 'Organization', id: b } })
  assert.equal((await inspect()).status, 'current')
  await names.doc('renamed-org').delete()
  assert.equal((await inspect()).status, 'inconsistent')
  assert.equal((await createRepository(actor, next)).status, 'conflict')
  assert.equal((await create(b, 'ACME LABS')).status, 'conflict')
})
