import assert from 'node:assert/strict'
import { adminFirestore } from '../../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import test from 'node:test'
import { browseResourcesForActor } from '../../../../../bootstrap/operations/repository/browse/browse-resources.server.ts'
import { searchResourcesForActor } from '../../../../../bootstrap/operations/account/search/search-resources.server.ts'

void test('探索與搜尋依來源權限及範圍讀取，撤權後重查不揭露資源', async (t) => {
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
    ...['r', 'own', 'private', 'outside', 'summary'].map((label) => fixture('repositories', label)),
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
    fixture('repositories', 'outside').set({
      ownerId: other,
      name: 'Search outside',
      nameKey: 'search outside',
      directRoles: [{ uid: member, role: 'read' }],
    }),
    fixture('repositories', 'summary').set({
      visibility: { visible: true, version: 1 },
      ownerId: other,
      name: 'Search summary',
      nameKey: 'search summary',
      directReaders: [member],
    }),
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
  assert.deepEqual(await lookup('SEARCH'), ['outside', 'own', 'p', 'r', 'summary'])
  await db.doc('users/' + peer).set({ displayName: name })
  assert.deepEqual(await lookup(name.toUpperCase()), [])
  await db.doc('users/' + member).set({ displayName: '自己' })
  assert.deepEqual(await lookup(name.toUpperCase()), ['peer'])
  assert.deepEqual(await lookup(name.toUpperCase(), org), [])
  assert.deepEqual(await lookup('%'), ['r'])
  assert.deepEqual(await lookup('SEARCH', other), ['outside', 'summary'])
  assert.deepEqual(await lookup('SEARCH', org), ['p', 'r'])
  const browse = () => browseResourcesForActor(actor, { subject: member, after: 'summary-' })
  const visible = await browse()
  assert.equal(visible.status, 'ok')
  assert.ok(visible.repositories.some(({ id }) => id === 'summary-' + suffix))
  assert.ok(!visible.repositories.some(({ id }) => id === 'outside-' + suffix))
  await Promise.all([
    fixture('repositories', 'outside').update({ directRoles: [] }),
    fixture('repositories', 'summary').update({ directReaders: [] }),
  ])
  assert.deepEqual(await lookup('SEARCH'), ['own', 'p', 'r'])
  assert.deepEqual(await lookup('SEARCH', other), [])
  assert.deepEqual(await browseResourcesForActor(actor, { subject: other }), {
    status: 'forbidden',
  })
  await owner.update({ version: 2, repositoryBasePermission: 'none' })
  assert.deepEqual(await lookup('search', org), ['p'])
  assert.deepEqual(await lookup('studio'), [org])
  await owner.update({ version: 3, members: [] })
  assert.deepEqual(await lookup('studio'), [])
  assert.deepEqual(await lookup('search'), ['own'])
  await fixture('repositories', 'summary').update({ visibility: { visible: false, version: 2 } })
  const unpublished = await browse()
  assert.equal(unpublished.status, 'ok')
  assert.ok(!unpublished.repositories.some(({ id }) => id === 'summary-' + suffix))
})

void test('多個 Owner 依各自讀權查完後，最末 Owner 的高順位項目仍進入前五十名', async () => {
  const { searchResources } =
    await import('../../../../../bootstrap/operations/account/search/search-resources.server.ts')
  const hosts = ['organization:a', 'organization:b']
  let active = 0
  let peak = 0
  const result = await searchResources(
    { subject: 'viewer', term: '' },
    {
      memberships: () => Promise.try(() => hosts.map((id) => ({ id, name: id }))),
      profiles: () => Promise.resolve([]),
      projects: () => Promise.resolve([]),
      directlyGrantedRepositories: () =>
        Promise.resolve([{ id: hosts[1] + '0', ownerId: hosts[1], name: 'A00' }]),
      repositories: async (owner, actor) => {
        assert.equal(actor, 'viewer')
        active++
        peak = Math.max(active, peak)
        await Promise.resolve()
        active--
        return Array.from({ length: 51 }, (_, i) => ({
          id: owner + i,
          name: (owner === hosts[1] ? 'A' : 'Z') + String(i).padStart(2, '0'),
        }))
      },
    },
  )
  const repos = result.hits.filter((h) => h.kind === 'repository')
  assert.equal(peak, 1)
  assert.equal(repos.length, 50)
  assert.ok(repos.every((r) => r.ownerId === hosts[1]))
  assert.equal(repos.at(-1)?.title, 'A49')
})
