import assert from 'node:assert/strict'
import { adminFirestore } from '../../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import test from 'node:test'
import { browseResourcesForActor } from '../../../../../bootstrap/operations/explore/browse/browse-resources.server.ts'
import { searchResourcesForActor } from '../../../../../bootstrap/operations/explore/search/search-resources.server.ts'

test('探索與搜尋依來源權限及範圍讀取，撤權後重查不揭露資源', async (t) => {
  const db = adminFirestore()
  const suffix = crypto.randomUUID()
  const org = 'organization:' + suffix
  const member = 'member-' + suffix
  const peer = 'peer-' + suffix
  const other = 'other-' + suffix
  const fixture = (collection: string, label: string) =>
    db.doc(collection + '/' + label + '-' + suffix)
  const owner = db.doc('accounts/' + org)
  const refs = [
    owner,
    ...['r', 'own', 'private'].map((label) => fixture('repositories', label)),
    ...['p', 'secret'].map((label) => fixture('projects', label)),
    db.doc('users/' + member),
    db.doc('users/' + peer),
  ]
  t.after(() => Promise.all(refs.map((ref) => ref.delete())))
  const name = 'Alice ' + suffix
  await Promise.all([
    owner.set({ version: 1, name: 'Studio North', members: [member], directOwners: [] }),
    db
      .doc('repositories/r-' + suffix)
      .set({ ownerId: org, name: 'Search%', nameKey: 'search%', archived: false }),
    db
      .doc('repositories/own-' + suffix)
      .set({ ownerId: member, name: 'Search', nameKey: 'search', archived: false }),
    db
      .doc('repositories/private-' + suffix)
      .set({ ownerId: other, name: 'Search', nameKey: 'search', archived: false }),
    db.doc('projects/p-' + suffix).set({ ownerId: org, number: 1, title: 'search plan' }),
    db.doc('projects/secret-' + suffix).set({ ownerId: other, number: 1, title: 'search plan' }),
  ])
  const actor = { subject: member }
  const lookup = async (term: string, ownerId?: string) => {
    const result = await searchResourcesForActor(actor, { term, subject: actor.subject, ownerId })
    assert.equal(result.status, 'ok')
    return result.hits
      .map(({ id }) => (id.startsWith('organization:') ? id : id.replace('-' + suffix, '')))
      .sort()
  }
  assert.deepEqual(await searchResourcesForActor(actor, { term: 'SEARCH', subject: other }), {
    status: 'forbidden',
  })
  assert.deepEqual(await lookup('SEARCH'), ['own', 'p', 'r'])
  await db.doc('users/' + peer).set({ displayName: name })
  assert.deepEqual(await lookup(name.toUpperCase()), [])
  await db.doc('users/' + member).set({ displayName: '自己' })
  assert.deepEqual(await lookup(name.toUpperCase()), ['peer'])
  assert.deepEqual(await lookup(name.toUpperCase(), org), [])
  assert.deepEqual(await lookup('%'), ['r'])
  assert.deepEqual(await lookup('SEARCH', other), [])
  assert.deepEqual(await lookup('SEARCH', org), ['p', 'r'])
  const browse = (ownerId: string) => browseResourcesForActor(actor, { subject: member, ownerId })
  const visible = await browse(org)
  assert.equal(visible.status, 'ok')
  assert.deepEqual(
    visible.repositories.map(({ id }) => id),
    ['r-' + suffix],
  )
  assert.deepEqual(
    visible.projects.map(({ id }) => id),
    ['p-' + suffix],
  )
  const empty = { status: 'ok', repositories: [], projects: [] }
  assert.deepEqual(await browse(other), empty)
  assert.deepEqual(await browseResourcesForActor(actor, { subject: other, ownerId: org }), {
    status: 'forbidden',
  })
  await owner.update({ version: 2, repositoryBasePermission: 'none' })
  assert.deepEqual(await lookup('search', org), ['p'])
  assert.deepEqual(await lookup('studio'), [org])
  await owner.update({ version: 3, members: [] })
  assert.deepEqual(await lookup('studio'), [])
  assert.deepEqual(await lookup('search'), ['own'])
  assert.deepEqual(await browse(org), empty)
})
