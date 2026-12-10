import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { firebaseApp } from '../app.browser'
import { emulatorApp, emulatorHost, firestoreEmulatorPort } from '../emulator.browser'

let connected = false

export function firebaseFirestore() {
  if (!__FIREBASE_LOCAL__) return getFirestore(firebaseApp())
  const db = getFirestore(emulatorApp())
  if (!connected) {
    connectFirestoreEmulator(db, emulatorHost, firestoreEmulatorPort)
    connected = true
  }
  return db
}
