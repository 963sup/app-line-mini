import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { firebaseApp } from '../app.browser'
import { authEmulatorPort, emulatorApp, emulatorHost } from '../emulator.browser'

export { signInWithCustomToken, signOut } from 'firebase/auth'

export function firebaseAuth() {
  if (!__FIREBASE_LOCAL__) return getAuth(firebaseApp())
  const auth = getAuth(emulatorApp())
  if (!auth.emulatorConfig) {
    connectAuthEmulator(auth, `http://${emulatorHost}:${authEmulatorPort}`, {
      disableWarnings: true,
    })
  }
  return auth
}
