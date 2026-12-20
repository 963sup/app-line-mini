import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { firebaseApp } from '../firebase-app.browser'
import { emulatorApp, emulatorHost, firestoreEmulatorPort } from '../firebase-emulator.browser'

const connected = new WeakSet<ReturnType<typeof getFirestore>>()

export function firebaseFirestore() {
  if (!__FIREBASE_LOCAL__) return getFirestore(firebaseApp())
  const db = getFirestore(emulatorApp())
  if (!connected.has(db)) {
    connectFirestoreEmulator(db, emulatorHost, firestoreEmulatorPort)
    connected.add(db)
  }
  return db
}
