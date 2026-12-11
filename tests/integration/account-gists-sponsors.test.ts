import assert from 'node:assert/strict'
import test from 'node:test'
import { parse } from 'valibot'
import { firestoreTest } from '../support/firestore.ts'
import { gistsForActor } from '../../src/bootstrap/operations/account/gists/gists.server.ts'
import type { GistCommand } from '../../src/contexts/account/contracts/operations/gists/gists.input.ts'
import { sponsorsForActor } from '../../src/bootstrap/operations/account/sponsors/sponsors.server.ts'
import { parseSponsors } from '../../src/contexts/account/contracts/operations/sponsors/sponsors.input.ts'
import { contract as sponsors } from '../../src/contexts/account/contracts/operations/sponsors/sponsors.contract.ts'

test('Gists enforce ownership, explicit public visibility and revisions', async (t) => {
  const db = firestoreTest(t)
  const run = (subject: string, command: GistCommand) => gistsForActor({ subject }, command, db)
  await db.doc('users/owner').set({ displayName: 'Owner' })
  const fields = {
    subject: 'owner',
    title: 'Example',
    filename: 'note.txt',
    content: 'sample',
    public: false,
  }
  assert.equal((await run('guest', { action: 'create', ...fields })).status, 'forbidden')
  const created = await run('owner', { action: 'create', ...fields })
  assert.equal(created.status, 'ok')
  assert.ok('id' in created && created.id)
  const { id } = created
  const outsider = async () => {
    const result = await run('guest', { action: 'list', owner: 'owner' })
    assert.ok('gists' in result)
    return result
  }
  assert.deepEqual((await outsider()).gists, [])
  assert.equal(
    (
      await run('owner', {
        action: 'edit',
        ...fields,
        id,
        revision: 1,
        public: true,
      })
    ).status,
    'ok',
  )
  assert.equal((await outsider()).gists?.[0]?.id, id)
  assert.equal(
    (await run('owner', { action: 'delete', subject: 'owner', id, revision: 1 })).status,
    'conflict',
  )
  assert.equal(
    (await run('owner', { action: 'delete', subject: 'owner', id, revision: 2 })).status,
    'ok',
  )
  assert.deepEqual((await outsider()).gists, [])
})

test('Gist 名額以交易重讀，搶最後一個名額只會新增一筆', async (t) => {
  const db = firestoreTest(t)
  const subject = 'capacity-owner'
  const fields = { title: '標題', filename: 'note.txt', content: '文字', public: false }
  const library = db.doc('accountGistLibraries/' + subject)
  await Promise.all([
    db.doc('users/' + subject).set({ displayName: 'Owner' }),
    library.set({
      gists: Array.from({ length: 29 }, (_, i) => ({
        ...fields,
        id: String(i),
        revision: 1,
        updatedAt: i,
      })),
    }),
  ])
  const create = () => gistsForActor({ subject }, { action: 'create', subject, ...fields }, db)
  const results = await Promise.all([create(), create()])
  assert.deepEqual(results.map((r) => r.status).sort(), ['conflict', 'ok'])
  assert.equal((await library.get()).get('gists').length, 30)
})

test('Sponsors use current organization ownership and omit unpublished links', async (t) => {
  const db = firestoreTest(t)
  const organizationId = 'organization:00000000-0000-0000-0000-000000000001'
  const org = db.doc('accounts/' + organizationId)
  await Promise.all([
    db.doc('users/owner').set({ displayName: 'Owner' }),
    db.doc('users/guest').set({ displayName: 'Guest' }),
    org.set({ name: 'Studio', members: ['owner', 'guest'], directOwners: ['owner'] }),
  ])
  const run = (subject: string, input: Parameters<typeof sponsorsForActor>[1]) =>
    sponsorsForActor({ subject }, input, db)
  const publication = {
    action: 'publish' as const,
    organizationId,
    url: 'https://example.com/support',
    description: 'Studio support',
  }
  assert.throws(() =>
    parseSponsors({ ...publication, subject: 'owner', url: 'javascript:alert(1)' }),
  )
  assert.equal((await run('guest', { ...publication, subject: 'guest' })).status, 'forbidden')
  assert.equal((await run('owner', { ...publication, subject: 'owner' })).status, 'ok')
  assert.equal(
    (
      await run('guest', {
        action: 'bookmark',
        accountId: organizationId,
        subject: 'guest',
      })
    ).status,
    'ok',
  )
  const list = async () => {
    const result = parse(sponsors.actions.list.output, await run('guest', { action: 'list' }))
    assert.equal(result.status, 'ok')
    return result
  }
  assert.equal((await list()).saved?.[0]?.id, organizationId)
  assert.equal(
    (await list()).owned?.some(({ id }) => id === organizationId),
    false,
  )
  assert.equal(
    (
      await run('owner', {
        action: 'unpublish',
        organizationId,
        subject: 'owner',
      })
    ).status,
    'ok',
  )
  assert.deepEqual((await list()).saved, [])
  const bookmarks = (subject: string) => run(subject, { action: 'listBookmarks' })
  assert.deepEqual(await bookmarks('guest'), {
    status: 'ok',
    bookmarks: [{ id: organizationId, name: organizationId, kind: 'Organization' }],
  })
  assert.deepEqual(await bookmarks('owner'), { status: 'ok', bookmarks: [] })
  assert.equal(
    (await run('guest', { action: 'bookmark', accountId: organizationId, subject: 'guest' }))
      .status,
    'not-found',
  )
  assert.deepEqual((await db.doc('users/guest').get()).get('savedSponsors'), [organizationId])
  assert.equal(
    (await run('guest', { action: 'removeBookmark', accountId: organizationId, subject: 'guest' }))
      .status,
    'ok',
  )
  assert.deepEqual((await db.doc('users/guest').get()).get('savedSponsors'), [])
  assert.deepEqual(await bookmarks('guest'), { status: 'ok', bookmarks: [] })
})

test('Concurrent saves compete for the final sponsor bookmark', async (t) => {
  const db = firestoreTest(t)
  const subject = 'reader'
  const user = db.doc('users/' + subject)
  const ids = Array.from({ length: 99 }, (_, i) => 'old-' + i)
  await Promise.all([
    user.set({ savedSponsors: ids }),
    ...['a', 'b'].map((id) => db.doc('users/' + id).set({ sponsorPublished: true })),
  ])
  const results = await Promise.all(
    ['a', 'b'].map((accountId) =>
      sponsorsForActor({ subject }, { action: 'bookmark', subject, accountId }, db),
    ),
  )
  assert.deepEqual(results.map((r) => r.status).sort(), ['conflict', 'ok'])
  assert.deepEqual((await user.get()).get('savedSponsors'), [
    ...ids,
    results[0].status === 'ok' ? 'a' : 'b',
  ])
})
