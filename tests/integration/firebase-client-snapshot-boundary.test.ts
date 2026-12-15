import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signInWithCustomToken } from 'firebase/auth'
import {
  collection,
  connectFirestoreEmulator,
  disableNetwork,
  doc,
  enableNetwork,
  getFirestore,
  setDoc,
  terminate,
} from 'firebase/firestore'
import '../../mocks/firebase/require-emulators.ts'
import { emulatorProject } from '../../src/infrastructure/integrations/firebase/emulators/address.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import {
  createFirebaseCustomToken,
  deleteFirebaseUser,
  ensureFirebaseUser,
} from '../../src/infrastructure/integrations/firebase-admin/auth/identity.server.ts'
import { firestoreCollection } from '../../src/infrastructure/integrations/firebase/client/firestore/collection.browser.ts'

async function eventually(assertion: () => void) {
  const deadline = Date.now() + 10_000
  for (;;) {
    try {
      assertion()
      return
    } catch (error) {
      if (Date.now() >= deadline) throw error
      await wait(30)
    }
  }
}

void test('actual Web SDK cache and pending writes never become published collection rows', async (t) => {
  const uid = 'provider-' + randomUUID()
  const admin = adminFirestore()
  const profile = admin.doc('users/' + uid)
  const template = profile.collection('issueTemplates').doc('confirmed')
  await ensureFirebaseUser(uid)
  await profile.set({ displayName: 'Provider verification' })
  await template.set({ name: 'confirmed', titles: 'step' })
  const app = initializeApp(
    { projectId: emulatorProject, apiKey: 'demo-local-key', appId: '1:123:web:local' },
    uid,
  )
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST, {
    disableWarnings: true,
  })
  const db = getFirestore(app)
  const [, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(':')
  connectFirestoreEmulator(db, '127.0.0.1', Number(port))
  t.after(async () => {
    await terminate(db)
    await deleteApp(app)
    await Promise.all([
      template.delete(),
      profile.collection('issueTemplates').doc('pending').delete(),
      profile.delete(),
      deleteFirebaseUser(uid),
    ])
  })
  await signInWithCustomToken(auth, await createFirebaseCustomToken(uid))
  const source = firestoreCollection(collection(db, 'users', uid, 'issueTemplates'), (row) => ({
    id: row.id,
    name: String(row.get('name')),
  }))
  const seen = new Set<string>()
  const subscription = source.subscribeChanges((changes) => {
    for (const change of changes) if (change.type !== 'delete') seen.add(change.value.name)
  })
  try {
    await source.preload()
    await eventually(() =>
      assert.deepEqual(
        source.toArray.map((row) => row.name),
        ['confirmed'],
      ),
    )
    await disableNetwork(db)
    await eventually(() => assert.equal(source.toArray.length, 0))
    const write = setDoc(doc(db, 'users', uid, 'issueTemplates', 'pending'), {
      name: 'new',
      titles: 'step',
    })
    // While disconnected, the SDK may have a local pending write; no source row may appear.
    await wait(100)
    assert.equal(source.toArray.length, 0)
    assert.equal(seen.has('new'), false)
    await enableNetwork(db)
    await write
    await eventually(() =>
      assert.deepEqual(source.toArray.map((row) => row.name).sort(), ['confirmed', 'new']),
    )
    // A denied local change is never shown as an authoritative row, even transiently.
    await assert.rejects(
      setDoc(doc(db, 'users', uid, 'issueTemplates', 'confirmed'), {
        name: 'unconfirmed-denied',
        titles: 'step',
      }),
    )
    await eventually(() =>
      assert.deepEqual(source.toArray.map((row) => row.name).sort(), ['confirmed', 'new']),
    )
    assert.equal(seen.has('unconfirmed-denied'), false)
  } finally {
    subscription.unsubscribe()
    await source.cleanup()
  }
})
