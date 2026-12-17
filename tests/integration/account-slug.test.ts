import { firestoreOwnership } from '../../src/infrastructure/persistence/account/firestore/ownership.server.ts'
import { publicAccountSummary } from '../../src/bootstrap/operations/account/directory/read-public-summary.server.ts'
import { createRepository } from '../../src/contexts/repository/domain/repository/repository.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import { Transaction } from 'firebase-admin/firestore'
import { listAddressesForActor } from '../../src/bootstrap/operations/account/addresses/list-addresses.server.ts'
import type { AddressTarget } from '../../src/contexts/account/contracts/application.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { slugsForActor } from '../../src/bootstrap/operations/account/slugs/slugs.server.ts'
import type { SlugInput } from '../../src/contexts/account/contracts/operations/slugs/slugs.input.ts'

const id = '10000000-0000-4000-8000-000000000001'
const other = '10000000-0000-4000-8000-000000000002'
const org = 'organization:' + id
async function fixture(t: TestContext) {
  const db = firestoreTest(t)
  const subject = 'alice'
  const repo = { subject, ownerId: subject, id, collection: 'Repository' } as const
  const change = {
    ...repo,
    action: 'change',
    slug: 'My_Project',
    generation: '0',
    expectedVersion: 0,
    requestId: 'first',
  } as const
  const resolve = {
    subject,
    collection: 'Repository',
    action: 'resolve',
    username: 'ALICE',
    slug: 'my_project',
  } as const
  const call = (input: SlugInput, actor: string = input.subject) =>
    slugsForActor({ subject: actor }, input, db)
  await db.doc('users/alice').create({ displayName: 'A', username: { name: 'alice', version: 1 } })
  await db.doc('users/bob').create({ displayName: 'B' })
  await db.doc('accountUsernames/alice').create({ kind: 'User', id: subject })
  for (const key of [id, other])
    await db
      .doc('repositories/' + key)
      .create({ ownerId: subject, name: key, nameKey: key, archived: false })
  const snapshot = async () =>
    (await db.collection('accountSlugs').get()).docs.map((d) => [d.id, d.data(), d.updateTime])
  return { db, repo, change, resolve, call, snapshot }
}

void test('scoped claims serialize and rejections preserve every document', async (t) => {
  const { change, call, snapshot } = await fixture(t)
  const results = await Promise.all([
    call(change),
    call({ ...change, id: other, requestId: 'second', slug: 'MY_PROJECT' }),
  ])
  assert.deepEqual(results.map((r) => r.status).sort(), ['conflict', 'ok'])
  const before = await snapshot()
  assert.equal(before.length, 3)
  assert.equal((await call({ ...change, slug: 'a--b' })).status, 'invalid')
  assert.equal((await call(change, 'bob')).status, 'forbidden')
  assert.equal((await call({ ...change, subject: 'bob' })).status, 'not-found')
  const firstWon = results[0].status === 'ok'
  assert.equal(
    (await call({ ...change, requestId: firstWon ? 'first' : 'second', slug: 'another' })).status,
    'conflict',
  )
  assert.deepEqual(await snapshot(), before)
  assert.equal(
    (
      await call({
        ...change,
        id: firstWon ? other : id,
        requestId: firstWon ? 'second' : 'first',
        slug: 'another',
      })
    ).status,
    'ok',
  )
})

void test('retry after rename cannot roll back or release history, old owner and child resolve directly', async (t) => {
  const { db, change, resolve, call, snapshot } = await fixture(t)
  const [a, b] = await Promise.all([call(change), call(change)])
  assert.equal(a.status, 'ok')
  assert.deepEqual(a, b)
  const rename = { ...change, slug: 'next', requestId: 'rename', expectedVersion: 1 }
  assert.equal((await call(rename)).status, 'ok')
  const before = await snapshot()
  assert.deepEqual(await call(change), a)
  assert.equal((await call({ ...change, id: other, requestId: 'take' })).status, 'conflict')
  assert.equal((await call({ ...rename, slug: 'stale', requestId: 'third' })).status, 'conflict')
  assert.deepEqual(await snapshot(), before)
  await db.doc('users/alice').update({ username: { name: 'new', version: 2 } })
  await db.doc('accountUsernames/new').create({ kind: 'User', id: 'alice' })
  assert.deepEqual(await call(resolve), {
    status: 'ok',
    ownerId: 'alice',
    id,
    generation: '0',
    version: 2,
    username: 'new',
    slug: 'next',
  })
  assert.equal((await call({ ...resolve, subject: 'bob' })).status, 'not-found')
  await db.doc('repositories/' + id).update({ archived: true })
  assert.equal((await call(resolve)).status, 'ok')
  assert.notEqual((await call({ ...change, expectedVersion: 2, requestId: 'again' })).status, 'ok')
  await db.doc('repositories/' + id).update({ archived: false, ownerGeneration: 2 })
  assert.equal((await call(resolve)).status, 'not-found')
  assert.equal((await call(change)).status, 'conflict')
  assert.equal(
    (await call({ ...change, generation: '2', requestId: 'returned' })).status,
    'conflict',
  )
  assert.deepEqual(await snapshot(), before)
})

void test('team and repository can share a slug, revocation and recreation invalidate team links', async (t) => {
  const { db, change, resolve, call, snapshot } = await fixture(t)
  const team = {
    ownerAccountId: org,
    id: org + '/' + id,
    name: '開發',
    members: ['alice', 'bob'],
    incarnation: other,
  }
  const doc = db.doc('accounts/' + org)
  await doc.create({
    name: 'Org',
    version: 1,
    members: ['alice', 'bob'],
    directOwners: ['alice'],
    teams: [team],
    username: { name: 'org', version: 1 },
  })
  await db.doc('accountUsernames/org').create({ kind: 'Organization', id: org })
  await db.doc('repositories/' + id).update({ ownerId: org })
  assert.equal((await call({ ...change, ownerId: org })).status, 'ok')
  const claim = {
    ...change,
    collection: 'Team',
    ownerId: org,
    generation: other,
    requestId: 'team',
  } as const
  assert.equal((await call(claim)).status, 'ok')
  const link = { ...resolve, collection: 'Team', username: 'org', subject: 'bob' } as const
  assert.equal((await call(link)).status, 'ok')
  const batch = async () =>
    listAddressesForActor(
      { subject: 'bob' },
      {
        subject: 'bob',
        targets: [
          { kind: 'Organization', id: org },
          { kind: 'Team', ownerId: org, id },
          { kind: 'Repository', ownerId: org, id },
        ],
      },
      db,
    )
  const address = { username: 'org', slug: 'my_project' }
  const account = { username: 'org', slug: null }
  assert.deepEqual(await batch(), { status: 'ok', addresses: [account, address, address] })
  const before = await snapshot()
  await doc.update({ teams: [{ ...team, members: ['alice'] }] })
  assert.equal((await call(link)).status, 'not-found')
  assert.deepEqual(await batch(), { status: 'ok', addresses: [account, null, address] })
  await doc.update({ teams: [{ ...team, incarnation: id }] })
  assert.equal((await call(link)).status, 'not-found')
  assert.deepEqual(await batch(), { status: 'ok', addresses: [account, null, address] })
  await doc.update({ members: ['alice'] })
  assert.deepEqual(await batch(), { status: 'ok', addresses: [null, null, null] })
  assert.equal((await call(claim)).status, 'conflict')
  assert.deepEqual(await snapshot(), before)
})

void test('unassigned owners, conflicting concurrent edits and broken canonical records fail closed', async (t) => {
  const { db, change, repo, resolve, call, snapshot } = await fixture(t)
  await db.doc('repositories/' + other).update({ ownerId: 'bob' })
  assert.equal(
    (await call({ ...change, id: other, ownerId: 'bob', subject: 'bob' })).status,
    'unassigned',
  )
  assert.deepEqual(await snapshot(), [])
  assert.equal((await call(change)).status, 'ok')
  const initial = new Set((await db.collection('accountSlugs').get()).docs.map((d) => d.id))
  const results = await Promise.all(
    ['left', 'right'].map((slug) => call({ ...change, slug, expectedVersion: 1, requestId: slug })),
  )
  assert.deepEqual(results.map((r) => r.status).sort(), ['conflict', 'ok'])
  const winner = await call(resolve)
  assert.equal(winner.status, 'ok')
  assert.equal(winner.version, 2)
  assert.equal(winner.slug, results[0].status === 'ok' ? 'left' : 'right')
  const before = await snapshot()
  assert.equal(before.length, 5)
  const newBinding = (await db.collection('accountSlugs').get()).docs.find(
    (d) => d.get('id') === id && !initial.has(d.id),
  )
  assert.ok(newBinding)
  await newBinding.ref.delete()
  const broken = await snapshot()
  assert.equal((await call(resolve)).status, 'not-found')
  assert.equal((await call({ ...repo, action: 'read' })).status, 'not-found')
  assert.equal(
    (await call({ ...change, expectedVersion: 2, requestId: 'revert' })).status,
    'conflict',
  )
  assert.deepEqual(await snapshot(), broken)
})

void test('two organization owners race on one team version and revoked owners cannot replay', async (t) => {
  const { db, change, call, snapshot } = await fixture(t)
  const doc = db.doc('accounts/' + org)
  await doc.create({
    name: 'Org',
    version: 1,
    members: ['alice', 'bob'],
    directOwners: ['alice', 'bob'],
    teams: [
      {
        ownerAccountId: org,
        id: org + '/' + id,
        name: 'Team',
        members: ['alice', 'bob'],
        incarnation: other,
      },
    ],
    username: { name: 'org', version: 1 },
  })
  await db.doc('accountUsernames/org').create({ kind: 'Organization', id: org })
  const claim = { ...change, collection: 'Team', ownerId: org, generation: other } as const
  assert.equal((await call(claim)).status, 'ok')
  const intents = ['alice', 'bob'].map((subject) => ({
    ...claim,
    subject,
    slug: subject,
    requestId: 'rename',
    expectedVersion: 1,
  }))
  const results = await Promise.all(intents.map((input) => call(input)))
  assert.deepEqual(results.map((r) => r.status).sort(), ['conflict', 'ok'])
  const winner = intents[results.findIndex((r) => r.status === 'ok')]
  const before = await snapshot()
  await doc.update({ directOwners: ['alice', 'bob'].filter((owner) => owner !== winner.subject) })
  assert.equal((await call(winner)).status, 'not-found')
  assert.deepEqual(await snapshot(), before)
})

void test('address lookup preserves order, requires both bindings and rejects stale generations without writes', async (t) => {
  const { db, call, change, snapshot } = await fixture(t)
  const repo = { kind: 'Repository', ownerId: 'alice', id } as const
  const targets: Array<AddressTarget> = [
    repo,
    { kind: 'User', id: 'alice' },
    { ...repo, id: other },
    { ...repo, ownerId: 'bob' },
    repo,
  ]
  const read = (subject = 'alice', actor = subject, rows = targets) =>
    listAddressesForActor({ subject: actor }, { subject, targets: rows }, db)
  assert.equal((await call(change)).status, 'ok')
  const profile = { username: 'alice', slug: null }
  const current = { username: 'alice', slug: 'my_project' }
  const before = await snapshot()
  assert.deepEqual(await read(), {
    status: 'ok',
    addresses: [current, profile, null, null, current],
  })
  assert.deepEqual(await read('bob'), {
    status: 'ok',
    addresses: [null, profile, null, null, null],
  })
  assert.deepEqual(await read('alice', 'bob'), { status: 'forbidden' })
  assert.deepEqual(await read('alice', 'alice', Array(101).fill(repo)), { status: 'forbidden' })
  await db.doc('repositories/' + id).update({ ownerGeneration: 2 })
  assert.deepEqual(await read(), { status: 'ok', addresses: [null, profile, null, null, null] })
  assert.deepEqual(await snapshot(), before)
  await db.doc('repositories/' + id).update({ ownerGeneration: 0 })
  await db.doc('users/alice').update({ username: { name: 'new', version: 2 } })
  await db.doc('accountUsernames/new').create({ kind: 'User', id: 'alice' })
  assert.equal(
    (await call({ ...change, slug: 'latest', expectedVersion: 1, requestId: 'rename' })).status,
    'ok',
  )
  assert.deepEqual(await read('alice', 'alice', [repo]), {
    status: 'ok',
    addresses: [{ username: 'new', slug: 'latest' }],
  })
  await db.doc('accountUsernames/new').delete()
  assert.deepEqual(await read(), { status: 'ok', addresses: targets.map(() => null) })
  await db.doc('accountUsernames/new').create({ kind: 'User', id: 'alice' })
  const bindings = (await db.collection('accountSlugs').get()).docs.filter(
    (d) => d.get('id') === id,
  )
  for (const d of bindings) await d.ref.delete()
  assert.deepEqual(await read('alice', 'alice', [repo]), { status: 'ok', addresses: [null] })
  await db.doc('users/bob').delete()
  assert.deepEqual(await read('bob'), { status: 'ok', addresses: targets.map(() => null) })
})

void test('one and many distinct assigned repositories use the same number of SDK batches', async (t) => {
  const { db, call, change } = await fixture(t)
  const rows: Array<AddressTarget> = []
  for (let i = 0; i < 16; i++) {
    const key = crypto.randomUUID()
    await db
      .doc('repositories/' + key)
      .create({ ownerId: 'alice', name: key, nameKey: key, archived: false })
    assert.equal(
      (await call({ ...change, id: key, slug: 'entry-' + i, requestId: 'claim-' + i })).status,
      'ok',
    )
    rows.push({ kind: 'Repository', id: key, ownerId: 'alice' })
  }
  const reads = t.mock.method(Transaction.prototype, 'get')
  const batches = t.mock.method(Transaction.prototype, 'getAll')
  for (const targets of [rows.slice(0, 1), rows, [...rows, ...rows]]) {
    batches.mock.resetCalls()
    const result = await listAddressesForActor(
      { subject: 'alice' },
      { subject: 'alice', targets },
      db,
    )
    assert.deepEqual(result, {
      status: 'ok',
      addresses: targets.map((_, i) => ({ username: 'alice', slug: 'entry-' + (i % 16) })),
    })
    const sizes = batches.mock.calls.map(
      (itemCall) => itemCall.arguments.filter((arg) => 'path' in arg).length,
    )
    t.diagnostic(JSON.stringify({ rows: targets.length, sizes }))
    const n = Math.min(targets.length, 16)
    assert.deepEqual(sizes, [1, 1, n, n, n])
    assert.equal(reads.mock.callCount(), 0)
  }
})

void test('repository return and recreation never revive public names from an earlier ownership', async (t) => {
  const { db, change, resolve, call, snapshot } = await fixture(t)
  const store = firestoreRepositories(db)
  const subject = 'alice'
  const owner = { id: subject, kind: 'User' } as const
  await db.doc('accounts/' + org).create({
    version: 1,
    name: 'Org',
    members: [subject],
    directOwners: [subject],
    username: { name: 'org', version: 1 },
  })
  await db.doc('accountUsernames/org').create({ kind: 'Organization', id: org })
  const move = {
    repositoryId: id,
    subject,
    sourceOwnerId: subject,
    destinationOwnerId: org,
    requestId: 'out',
  }
  const targets: Array<AddressTarget> = [
    { kind: 'Repository', ownerId: subject, id },
    { kind: 'Repository', ownerId: org, id },
  ]
  const addresses = () => listAddressesForActor({ subject }, { subject, targets }, db)
  const renamed = { ...resolve, slug: 'renamed' }
  const destination = { ...resolve, username: 'org' }
  assert.equal((await call(change)).status, 'ok')
  assert.equal(
    (await call({ ...change, slug: 'renamed', requestId: 'rename', expectedVersion: 1 })).status,
    'ok',
  )
  assert.equal((await call(resolve)).status, 'ok')
  assert.ok(await store.transfer(move, null, 1))
  assert.ok(await store.transfer(move, null, 1))
  assert.equal((await call(resolve)).status, 'not-found')
  assert.equal((await call(renamed)).status, 'not-found')
  assert.equal(
    (await call({ ...change, ownerId: org, generation: '1', requestId: 'dest' })).status,
    'ok',
  )
  assert.equal((await call(destination)).status, 'ok')
  assert.deepEqual(await addresses(), {
    status: 'ok',
    addresses: [null, { username: 'org', slug: 'my_project' }],
  })
  assert.ok(
    await store.transfer(
      { ...move, sourceOwnerId: org, destinationOwnerId: subject, requestId: 'back' },
      1,
      null,
    ),
  )
  const returned = await snapshot()
  assert.equal(await store.transfer(move, null, 1), false)
  for (const link of [resolve, renamed, destination])
    assert.equal((await call(link)).status, 'not-found')
  assert.deepEqual(await addresses(), { status: 'ok', addresses: [null, null] })
  assert.equal((await call(change)).status, 'conflict')
  const fresh = { ...change, generation: '2', requestId: 'fresh', slug: 'fresh' }
  assert.equal((await call({ ...fresh, generation: '0', requestId: 'stale' })).status, 'conflict')
  for (const { slug } of [resolve, renamed])
    assert.equal((await call({ ...fresh, slug, requestId: 'take-' + slug })).status, 'conflict')
  assert.deepEqual(await snapshot(), returned)
  assert.equal((await call(fresh)).status, 'ok')
  const latest = { ...resolve, slug: 'fresh' }
  assert.equal((await call(latest)).status, 'ok')
  const beforeDelete = await snapshot()
  assert.ok(await store.remove(subject, id))
  const replacement = crypto.randomUUID()
  assert.ok(
    await store.create(
      createRepository({ id: replacement, name: id, owner }, subject, Date.now()),
      subject,
    ),
  )
  assert.equal(await store.readableOwner(replacement, subject, subject), subject)
  assert.equal((await call(fresh)).status, 'not-found')
  for (const { slug } of [resolve, renamed, latest]) {
    assert.equal((await call({ ...resolve, slug })).status, 'not-found')
    assert.equal(
      (await call({ ...change, id: replacement, slug, requestId: 'new-' + slug })).status,
      'conflict',
    )
  }
  assert.deepEqual(await addresses(), { status: 'ok', addresses: [null, null] })
  assert.deepEqual(await snapshot(), beforeDelete)
})

void test('公開短網址僅揭露名稱，撤回與轉移立即失效', async (t) => {
  const { db, call, change } = await fixture(t)
  const read = () => publicAccountSummary({ username: 'Alice', slug: change.slug }, db)
  const ref = db.doc('repositories/' + id)
  assert.equal((await call(change)).status, 'ok')
  assert.deepEqual(await read(), { status: 'not-found' })
  await ref.update({ visibility: { visible: true } })
  assert.deepEqual(await read(), { status: 'ok', title: id })
  await ref.update({ visibility: { visible: false } })
  assert.deepEqual(await read(), { status: 'not-found' })
  await ref.update({ visibility: { visible: true }, ownerGeneration: 2 })
  assert.deepEqual(await read(), { status: 'not-found' })
})
void test('企業與團隊代稱獨立、舊名一跳、撤權及重建失效', async (t) => {
  const { db, call, change } = await fixture(t)
  const ownerId = 'enterprise:' + id
  const ref = db.doc('accounts/' + ownerId)
  const team = {
    id: ownerId + '/' + other,
    ownerAccountId: ownerId,
    name: 'QA',
    members: ['alice'],
    incarnation: 'v1',
  }
  await ref.set({
    members: ['alice', 'bob'],
    directOwners: ['alice'],
    version: 1,
    name: '企業',
    visible: true,
    teams: [team],
  })
  const claim = {
    ...change,
    collection: 'Enterprise',
    ownerId,
    slug: 'acme',
    generation: ownerId,
  } as const
  assert.equal((await call({ ...claim, subject: 'bob' })).status, 'not-found')
  assert.equal((await call(claim)).status, 'ok')
  assert.equal(
    (
      await call({
        ...claim,
        collection: 'EnterpriseTeam',
        id: other,
        generation: 'v1',
        requestId: 'team',
      })
    ).status,
    'ok',
  )
  assert.equal(
    (await call({ ...claim, slug: 'new', requestId: 'rename', expectedVersion: 1 })).status,
    'ok',
  )
  assert.deepEqual(await publicAccountSummary({ enterprise: 'acme' }, db), {
    status: 'ok',
    title: '企業',
  })
  const query = {
    action: 'resolve',
    collection: 'EnterpriseTeam',
    username: 'acme',
    slug: 'acme',
    subject: 'alice',
  } as const
  const found = await call(query)
  assert.equal(found.status, 'ok')
  assert.equal(found.username, 'new')
  assert.equal((await call({ ...query, subject: 'bob' })).status, 'not-found')
  await ref.update({ visible: false, teams: [{ ...team, incarnation: 'v2' }] })
  assert.equal((await call(query)).status, 'not-found')
  assert.equal((await publicAccountSummary({ enterprise: 'acme' }, db)).status, 'not-found')
})

void test('新團隊自動占名，停用與重建不重派，公開組織不公開團隊', async (t) => {
  const { db, call } = await fixture(t)
  const account = db.doc('accounts/' + org)
  await account.set({
    name: '測試組織',
    version: 1,
    username: { name: 'acme', version: 1 },
    members: ['alice'],
    directOwners: ['alice'],
  })
  await db.doc('accountUsernames/acme').set({ kind: 'Organization', id: org })
  const summary = () => publicAccountSummary({ username: 'ACME' }, db)
  assert.deepEqual(await summary(), { status: 'not-found' })
  const store = firestoreOwnership(db)
  const team = {
    ownerAccountId: org,
    id: org + '/' + id,
    name: 'Field Ops',
    incarnation: 'first',
    members: ['alice'],
  }
  assert.ok(await store.save(org, 1, { teams: [team], visible: true }))
  assert.deepEqual(await summary(), { status: 'ok', title: '測試組織' })
  const resolve = {
    subject: 'alice',
    action: 'resolve',
    collection: 'Team',
    username: 'acme',
    slug: 'field-ops',
  } as const
  assert.equal((await call(resolve)).status, 'ok')
  assert.ok(await store.save(org, 2, { teams: [] }))
  assert.equal((await call(resolve)).status, 'not-found')
  assert.ok(await store.save(org, 3, { teams: [{ ...team, incarnation: 'another' }] }))
  assert.equal((await call(resolve)).status, 'not-found')
})
