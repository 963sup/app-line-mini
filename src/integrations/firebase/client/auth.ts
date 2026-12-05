import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { firebaseApp } from './app'
import { emulatorApp, emulatorHost, emulatorPorts } from './emulator-client'

export { signInWithCustomToken, signOut } from 'firebase/auth'

export function firebaseAuth() {
  if (!__FIREBASE_LOCAL__) return getAuth(firebaseApp())
  const auth = getAuth(emulatorApp())
  if (!auth.emulatorConfig) {
    connectAuthEmulator(auth, `http://${emulatorHost}:${emulatorPorts.auth.port}`, {
      disableWarnings: true,
    })
  }
  return auth
}
