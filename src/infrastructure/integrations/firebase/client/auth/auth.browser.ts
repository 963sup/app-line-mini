import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { firebaseApp } from '../app.browser'
import { authEmulatorPort, emulatorApp, emulatorHost } from '../emulator.browser'

export { signInWithCustomToken, signOut } from 'firebase/auth'

export function firebaseAuth() {
  if (!__FIREBASE_LOCAL__) return getAuth(firebaseApp())
  const auth = getAuth(emulatorApp())
  const existing = auth.emulatorConfig
  if (
    existing &&
    (existing.host !== emulatorHost ||
      existing.port !== authEmulatorPort ||
      existing.protocol !== 'http')
  )
    throw Error('Firebase Auth Emulator 與工作區設定不一致')
  if (!existing) {
    connectAuthEmulator(auth, `http://${emulatorHost}:${authEmulatorPort}`, {
      disableWarnings: true,
    })
  }
  return auth
}
