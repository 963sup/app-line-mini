import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreWiki } from '../../../../../bootstrap/dependencies/repository/firestore/wiki.server.ts'

void test('Wiki 路徑保留歷史、原版本與授權', async (t) => {
  const db = firestoreTest(t)
  await db
    .doc('repositories/r')
    .set({ ownerId: 'u', name: 'wiki', nameKey: 'wiki', archived: false })
  const scope = { repositoryId: 'r', ownerId: 'u', subject: 'u', ownerVersion: null } as const
  const { save: write, rename, reader: read } = firestoreWiki(db, scope)
  for (const slug of ['guide', 'other'])
    assert.ok(await write({ slug, content: slug, expectedVersion: 0 }))
  const change = { slug: 'guide', newSlug: 'manual', expectedPathVersion: 0 }
  assert.equal(await rename({ ...change, newSlug: 'other' }), false)
  assert.deepEqual(await Promise.all([rename(change), rename(change)]), [true, true])
  assert.equal((await read.revision('guide', 1))?.slug, 'manual')
  assert.equal((await read.revision('manual', 1))?.content, 'guide')
  assert.equal(await write({ slug: 'manual', content: 'shadow', expectedVersion: 0 }), false)
  assert.ok(await write({ slug: 'manual', content: 'updated', expectedVersion: 1 }))
  const moves = await Promise.all([
    rename({ slug: 'manual', newSlug: 'moved', expectedPathVersion: 1 }),
    rename({ slug: 'other', newSlug: 'moved', expectedPathVersion: 0 }),
  ])
  assert.deepEqual(
    moves.slice().sort((left, right) => Number(left) - Number(right)),
    [false, true],
  )
  const canonical = moves[0] ? 'moved' : 'manual'
  assert.ok(
    await rename({ slug: canonical, newSlug: 'guide', expectedPathVersion: moves[0] ? 2 : 1 }),
  )
  assert.equal((await read.revision('manual'))?.content, 'updated')
  assert.equal((await read.list()).length, 2)
  assert.equal(
    await firestoreWiki(db, { ...scope, subject: 'other' }).reader.revision('manual'),
    undefined,
  )
  await db.doc('repositories/r').update({ archived: true })
  assert.equal(
    await rename({ slug: 'guide', newSlug: 'archived', expectedPathVersion: moves[0] ? 3 : 2 }),
    false,
  )
})
