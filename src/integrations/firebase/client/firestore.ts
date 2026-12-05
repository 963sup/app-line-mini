import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { firebaseApp } from './app'
import { emulatorApp, emulatorHost, emulatorPorts } from './emulator-client'

let connected = false

export function firebaseFirestore() {
  if (!__FIREBASE_LOCAL__) return getFirestore(firebaseApp())
  const db = getFirestore(emulatorApp())
  if (!connected) {
    connectFirestoreEmulator(db, emulatorHost, emulatorPorts.firestore.port)
    connected = true
  }
  return db
}
