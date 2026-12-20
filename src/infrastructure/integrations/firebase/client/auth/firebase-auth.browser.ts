import {
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth'
import { firebaseApp } from '../firebase-app.browser'
import { authEmulatorPort, emulatorApp, emulatorHost } from '../firebase-emulator.browser'

export { signInWithCustomToken, signOut } from 'firebase/auth'

let instance: ReturnType<typeof initializeAuth> | undefined

export function firebaseAuth() {
  if (instance) return instance
  // LIFF exchanges custom tokens. Keep the SDK's persistence order without popup/redirect code.
  const auth = initializeAuth(__FIREBASE_LOCAL__ ? emulatorApp() : firebaseApp(), {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
  })
  if (!__FIREBASE_LOCAL__) {
    instance = auth
    return auth
  }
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
  instance = auth
  return auth
}
