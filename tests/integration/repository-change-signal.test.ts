import { readCompleteView } from '../../src/infrastructure/persistence/repository/firestore/read-complete-view.server.ts'
import { runFirestoreTransaction } from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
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

void test('retired change documents stay inaccessible to owner, collaborator and anonymous readers', async (t) => {
  const host = process.env.FIRESTORE_EMULATOR_HOST
  assert.ok(isLoopbackEmulator(host))
  const db = adminFirestore()
  const uid = crypto.randomUUID()
  const repo = db.collection('repositories').doc()
  const user = db.doc('users/' + uid)

  const other = crypto.randomUUID()
  const paths = [
    ...['collaboration', 'versions', 'metadata', 'actions', 'activity', 'traffic'].map(
      (k) => repo.path + '/changes/' + k,
    ),
    repo.path + '/activityChanges/' + uid,
    'repositoryDirectoryChanges/' + uid,
    'projectDirectoryChanges/' + uid,
  ]
  const clients = [uid, other, undefined].map((actor) => {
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
    await Promise.all([
      repo.delete(),
      user.delete(),
      db.doc('users/' + other).delete(),
      ...paths.map((path) => db.doc(path).delete()),
    ])
  })
  await Promise.all([
    user.set({ displayName: 'owner' }),
    db.doc('users/' + other).set({ displayName: 'other' }),
    repo.set({ ownerId: uid, directRoles: [{ uid: other, role: 'read' }] }),
    ...paths.map((path) => db.doc(path).set({ changedAt: 1 })),
  ])
  const denied = { code: 'permission-denied' }
  assert.equal((await getDocFromServer(doc(clients[0], repo.path))).exists(), true)
  for (const client of clients) {
    for (const path of paths) {
      const ref = doc(client, path)
      await assert.rejects(getDocFromServer(ref), denied)
      await assert.rejects(setDoc(ref, { changedAt: 2 }), denied)
    }
    await assert.rejects(getDocs(collection(client, repo.path + '/changes')), denied)
    await assert.rejects(getDocFromServer(doc(client, repo.path + '/events/private')), denied)
  }
  for (const path of paths) assert.deepEqual((await db.doc(path).get()).data(), { changedAt: 1 })
})

void test('a complete view accepts the boundary and refuses a truncated prefix', async (t) => {
  const db = adminFirestore()
  const events = db.collection('repositories').doc().collection('events')
  const first = events.doc()
  const second = events.doc()
  t.after(async () => {
    await Promise.all([first.delete(), second.delete()])
  })
  const read = () =>
    runFirestoreTransaction(db, (tx) => readCompleteView(tx, events, 1), { readOnly: true })
  assert.equal((await read()).size, 0)
  await first.set({ occurredAt: 1 })
  assert.equal((await read()).size, 1)
  await second.set({ occurredAt: 2 })
  await assert.rejects(read, /exceeds complete read capacity/)
})
