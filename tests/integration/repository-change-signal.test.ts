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

test('collaboration timestamp requires full source access, cannot be forged or listed, and follows revocation', async (t) => {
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
  assert.equal((await getDocFromServer(ref)).exists(), false)
  await assert.rejects(
    db.runTransaction(async (tx) => {
      markCollaborationChange(db, tx, repo.id)
      throw Error('rollback')
    }),
    /rollback/,
  )
  assert.equal((await signal.get()).exists, false)
  await db.runTransaction(async (tx) => markCollaborationChange(db, tx, repo.id))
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
