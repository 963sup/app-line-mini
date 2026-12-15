import { awaitChangeForActor } from '../../src/bootstrap/operations/repository/insights/await-change.server.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { deleteApp, initializeApp } from 'firebase/app'
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  setDoc,
  terminate,
} from 'firebase/firestore'
import {
  emulatorProject,
  isLoopbackEmulator,
} from '../../src/infrastructure/integrations/firebase/emulators/address.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { markCollaborationChange } from '../../src/infrastructure/persistence/repository/firestore/collaboration-change.server.ts'

void test('collaboration timestamp requires full source access, cannot be forged or listed, and follows revocation', async (t) => {
  const host = process.env.FIRESTORE_EMULATOR_HOST
  assert.ok(isLoopbackEmulator(host))
  const db = adminFirestore()
  const uid = crypto.randomUUID()
  const repo = db.collection('repositories').doc()
  const user = db.doc('users/' + uid)
  const org = db.doc('accounts/organization:' + crypto.randomUUID())
  const signal = repo.collection('changes').doc('collaboration')
  const clients = [uid, undefined].map((actor) => {
    const app = initializeApp({ projectId: emulatorProject }, crypto.randomUUID())
    const client = getFirestore(app)
    connectFirestoreEmulator(
      client,
      '127.0.0.1',
      Number(host.split(':')[1]),
      actor ? { mockUserToken: { sub: actor } } : {},
    )
    t.after(async () => {
      await terminate(client)
      await deleteApp(app)
    })
    return client
  })
  t.after(async () => {
    await Promise.all([signal.delete(), repo.delete(), user.delete(), org.delete()])
  })
  await user.set({ displayName: 'Owner' })
  await repo.set({ ownerId: uid })
  const ref = doc(clients[0], signal.path)
  const denied = { code: 'permission-denied' }
  for (const channel of ['versions', 'actions', 'metadata']) {
    const target = doc(clients[0], repo.path + '/changes/' + channel)
    assert.equal((await getDocFromServer(target)).exists(), false)
    await assert.rejects(setDoc(target, { changedAt: 0 }), denied)
  }
  for (const channel of ['activity', 'traffic', 'unknown'])
    await assert.rejects(
      getDocFromServer(doc(clients[0], repo.path + '/changes/' + channel)),
      denied,
    )
  for (const directory of ['projectDirectoryChanges', 'repositoryDirectoryChanges']) {
    assert.equal((await getDocFromServer(doc(clients[0], directory, uid))).exists(), false)
    await assert.rejects(getDocFromServer(doc(clients[0], directory, 'other')), denied)
  }
  assert.equal((await getDocFromServer(ref)).exists(), false)
  await assert.rejects(
    db.runTransaction((tx) =>
      Promise.try(() => {
        markCollaborationChange(db, tx, repo.id)
        throw Error('rollback')
      }),
    ),
    /rollback/,
  )
  assert.equal((await signal.get()).exists, false)
  await db.runTransaction((tx) => Promise.try(() => markCollaborationChange(db, tx, repo.id)))
  const original = (await getDocFromServer(ref)).data()
  assert.deepEqual(Object.keys(original ?? {}), ['changedAt'])
  await assert.rejects(getDocFromServer(doc(clients[1], signal.path)), denied)
  await assert.rejects(setDoc(ref, { changedAt: 0 }), denied)
  await assert.rejects(getDocs(collection(clients[0], repo.path + '/changes')), denied)
  await assert.rejects(getDocFromServer(doc(clients[0], repo.path + '/events/private')), denied)
  await repo.set({ ownerId: 'other', directReaders: [uid], visibility: { visible: true } })
  await assert.rejects(getDocFromServer(ref), denied)
  await repo.update({ directRoles: [{ uid, role: 'read' }] })
  assert.deepEqual((await getDocFromServer(ref)).data(), original)
  await org.set({ members: [uid], directOwners: [], repositoryBasePermission: 'none' })
  await repo.set({ ownerId: org.id })
  await assert.rejects(getDocFromServer(ref), denied)
  await org.update({ repositoryBasePermission: 'read' })
  assert.deepEqual((await getDocFromServer(ref)).data(), original)
  await org.update({ members: [] })
  await assert.rejects(getDocFromServer(ref), denied)
})

void test('inherited team subscription follows changes and rejects revoked ancestry and protected channels', async (t) => {
  assert.ok(isLoopbackEmulator(process.env.FIRESTORE_EMULATOR_HOST))
  const db = adminFirestore()
  const subject = crypto.randomUUID()
  const account = db.doc('accounts/organization:' + crypto.randomUUID())
  const repo = db.collection('repositories').doc()
  const clock = repo.collection('changes').doc('collaboration')
  const actor = { subject }
  const input = { subject, channel: 'collaboration', id: repo.id } as const
  const signal = AbortSignal.timeout(10000)
  t.after(async () => {
    await Promise.all([account.delete(), repo.delete(), clock.delete()])
  })
  await account.set({
    members: [subject],
    directOwners: [],
    version: 1,
    repositoryBasePermission: 'none',
    teams: [
      { ownerAccountId: account.id, id: 'parent', incarnation: 'p', members: [] },
      {
        ownerAccountId: account.id,
        id: 'child',
        incarnation: 'c',
        parentTeamId: 'parent',
        members: [subject],
      },
    ],
  })
  await repo.set({
    ownerId: account.id,
    name: 'repo',
    archived: false,
    teamReads: [{ id: 'parent', incarnation: 'p', role: 'read' }],
  })
  const wait = (since?: string) => awaitChangeForActor(actor, { ...input, since }, signal)
  assert.deepEqual(await wait(), { status: 'ok', revision: '' })
  for (const request of [
    { ...input, subject: 'someone' },
    { ...input, channel: 'traffic' as const },
    { ...input, id: account.id, channel: 'repositories' as const },
  ]) {
    assert.equal((await awaitChangeForActor(actor, request, signal)).status, 'forbidden')
  }
  const pending = wait('')
  await db.runTransaction((tx) => Promise.try(() => markCollaborationChange(db, tx, repo.id)))
  const changed = await pending
  assert.equal(changed.status, 'ok')
  assert.ok(changed.revision)
  const revoked = wait(changed.revision)
  await account.update({ teams: [] })
  await db.runTransaction((tx) => Promise.try(() => markCollaborationChange(db, tx, repo.id)))
  assert.equal((await revoked).status, 'forbidden')
})
