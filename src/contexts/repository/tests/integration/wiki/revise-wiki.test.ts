import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreWiki } from '../../../../../bootstrap/dependencies/repository/firestore/wiki.server.ts'
import { reviseWiki } from '../../../application/commands/wiki/revise-wiki.ts'

void test('Wiki 修訂、並行重送、衝突、封存及撤權', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  await Promise.all([
    account.set({ version: 1, members: ['u', 'm'], directOwners: ['u'] }),
    db
      .doc('repositories/r')
      .set({ ownerId: 'organization:a', name: 'r', nameKey: 'r', archived: false }),
  ])
  const scope = { repositoryId: 'r', ownerId: 'organization:a', subject: 'u', ownerVersion: 1 }
  const { save } = firestoreWiki(db, scope)
  const { reader: read } = firestoreWiki(db, { ...scope, subject: 'm' })
  const first = { slug: 'guide', content: 'first', expectedVersion: 0 }
  assert.equal((await reviseWiki(false, first, save)).status, 'forbidden')
  assert.ok(await save(first))
  assert.ok(await save(first))
  assert.equal(await save({ ...first, content: 'duplicate' }), false)
  const change = { ...first, expectedVersion: 1 }
  assert.deepEqual(
    (
      await Promise.all([save({ ...change, content: 'A' }), save({ ...change, content: 'B' })])
    ).sort((left, right) => Number(left) - Number(right)),
    [false, true],
  )
  assert.deepEqual(await read.list(), [{ slug: 'guide', version: 2 }])
  assert.equal((await read.revision('guide', 1))?.content, 'first')
  await db.doc('repositories/r').update({ archived: true })
  assert.equal(await save({ ...first, expectedVersion: 2 }), false)
  assert.equal((await read.revision('guide'))?.version, 2)
  await db.doc('repositories/r').update({ archived: false })
  await account.update({ version: 2, members: [], directOwners: [] })
  assert.deepEqual(await read.list(), [])
  assert.equal(await read.revision('guide', 1), undefined)
  assert.equal(await save({ ...first, expectedVersion: 2 }), false)
})
