import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import {
  firestoreStars,
  popularRepositories,
  repositoryRows,
} from '../../../../../bootstrap/dependencies/repository/firestore/stars.server.ts'
import { setStar } from '../../../application/commands/star/set-star.ts'

void test('星標唯一、重送及撤權，取消保留來源', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:x')
  await Promise.all([
    db.doc('users/reader').set({ displayName: 'reader' }),
    db.doc('users/peer').set({ displayName: 'peer' }),
    account.set({ version: 1, members: ['reader', 'peer'], directOwners: [] }),
    db
      .doc('repositories/r')
      .set({ ownerId: 'organization:x', name: 'r', nameKey: 'r', archived: false }),
  ])
  const { set, reader: read } = firestoreStars(db, 'reader')
  assert.ok((await Promise.all([set('r', true), set('r', true)])).every(Boolean))
  assert.deepEqual(await read.summary('r'), { starred: true, count: 1 })
  const peer = firestoreStars(db, 'peer')
  assert.deepEqual(await peer.reader.summary('r'), { starred: false, count: 1 })
  assert.ok(await peer.set('r', true))
  assert.deepEqual(await read.summary('r'), { starred: true, count: 2 })
  await account.update({ version: 2, members: ['peer'] })
  assert.equal(await read.summary('r'), undefined)
  assert.deepEqual(await read.list(), [])
  assert.equal((await setStar('r', true, set)).status, 'not-found')
  assert.equal((await setStar('r', false, set)).status, 'not-found')
  assert.deepEqual(await peer.reader.summary('r'), { starred: true, count: 2 })
  await account.update({ version: 3, members: ['reader', 'peer'] })
  assert.ok(await set('r', false))
  assert.ok(await set('r', false))
  assert.deepEqual(await read.summary('r'), { starred: false, count: 1 })
  assert.deepEqual(await peer.reader.summary('r'), { starred: true, count: 1 })
  assert.ok(await peer.set('r', false))
  assert.deepEqual(await read.summary('r'), { starred: false, count: 0 })
})

void test('熱門庫依收到的星標排序，名單依查閱者即時授權', async (t) => {
  const db = firestoreTest(t)
  for (const name of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
    await db
      .doc('repositories/' + name)
      .set({ name, ownerId: 'owner', directReaders: name === 'a' ? ['guest'] : [] })
  }
  await firestoreStars(db, 'owner').set('g', true)
  const ranked = await popularRepositories(db, 'owner', 'owner')
  assert.deepEqual(
    ranked.map((row) => row.id),
    ['g', 'a', 'b', 'c', 'd', 'e'],
  )
  assert.equal(ranked[0].count, 1)
  assert.deepEqual(await popularRepositories(db, 'guest', 'owner'), [
    { id: 'a', name: 'a', count: null },
  ])
  await db.doc('repositories/a').update({ directReaders: [] })
  assert.deepEqual(await popularRepositories(db, 'guest', 'owner'), [])
})

void test('清單顯示庫文件修改時間、個人星標與近三十個 UTC 日的 Issue 活動', async (t) => {
  const db = firestoreTest(t)
  const repo = db.doc('repositories/row')
  await repo.set({ ownerId: 'owner', name: '列表', directReaders: ['guest'] })
  const now = Date.now()
  await Promise.all([
    db.doc('issues/new').set({ repositoryId: 'row', createdAt: now }),
    db.doc('issues/old').set({ repositoryId: 'row', createdAt: now - 31 * 86400000 }),
  ])
  await firestoreStars(db, 'owner').set('row', true)
  const [entry] = await repositoryRows(db, 'owner', 'owner')
  assert.equal(entry.modifiedAt, (await repo.get()).updateTime?.toMillis())
  assert.equal(entry.activity?.starred, true)
  assert.equal(entry.activity.days.length, 30)
  assert.equal(entry.activity.days.at(-1), 1)
  assert.equal(
    entry.activity.days.reduce((a, b) => a + b),
    1,
  )
  const [summary] = await repositoryRows(db, 'guest', 'owner')
  assert.equal(summary.modifiedAt, undefined)
  assert.equal(summary.activity, null)
})

void test('私人清單依操作者歸類，撤星移除歸類，瀏覽別人星標時重新授權', async (t) => {
  const db = firestoreTest(t)
  const owner = firestoreStars(db, 'owner')
  const guest = firestoreStars(db, 'guest', 'owner')
  await db
    .doc('accounts/organization:team')
    .set({ version: 1, members: ['owner', 'guest'], directOwners: [] })
  await db
    .doc('repositories/r')
    .set({ ownerId: 'organization:team', name: 'r', description: '工具庫' })
  await db.doc('files/source').set({ repositoryId: 'r', id: 'revision' })
  await db.doc('fileRevisions/revision').set({ repositoryId: 'r', file: { name: 'index.ts' } })
  await owner.updateList('工作')
  await Promise.all([owner.updateList('工作'), owner.updateList('參考')])
  assert.deepEqual((await owner.lists()).sort(), ['參考', '工作'].sort())
  assert.equal(await owner.updateList('工作', 'r'), false)
  await owner.set('r', true)
  await owner.updateList('工作', 'r')
  await owner.set('r', true)
  assert.deepEqual((await owner.reader.list())[0].lists, ['工作'])
  const [row] = await guest.reader.list()
  assert.deepEqual(row.languages, ['TypeScript'])
  assert.equal(row.description, '工具庫')
  assert.equal(row.viewerStarred, false)
  assert.deepEqual(row.lists, [])
  await db.doc('accounts/organization:team').update({ version: 2, members: ['owner'] })
  assert.deepEqual(await guest.reader.list(), [])
  await owner.set('r', false)
  await owner.set('r', true)
  assert.deepEqual((await owner.reader.list())[0].lists, [])
})
