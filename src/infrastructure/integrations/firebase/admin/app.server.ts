import { serverEnv } from '../../../../environments/server.server.ts'
import { emulatorProject, isLoopbackEmulator } from '../emulators/address.ts'
import { getApps, initializeApp, type App } from 'firebase-admin/app'
import type { GoogleAuth } from 'google-auth-library'
import { workloadIdentity } from '../server/workload-identity.server.ts'

const federatedClients = new WeakMap<App, GoogleAuth>()
export function federatedAuth(app: App) {
  return federatedClients.get(app)
}

export function adminApp() {
  const emulator = serverEnv('FIRESTORE_EMULATOR_HOST')
  const authEmulator = serverEnv('FIREBASE_AUTH_EMULATOR_HOST')
  if (emulator && !isLoopbackEmulator(emulator)) throw new Error('非預期的身分模擬器位置')
  if (
    Boolean(emulator) !== Boolean(authEmulator) ||
    (authEmulator && !isLoopbackEmulator(authEmulator))
  )
    throw new Error('Firebase 身分與資料模擬器必須同時使用')
  if (serverEnv('VERCEL_ENV') === 'production' && emulator)
    throw new Error('Production 禁止連接 Firebase Emulator')
  const projectId = emulator
    ? emulatorProject
    : (serverEnv('FIREBASE_PROJECT_ID') ?? 'app-line-mini')
  const name = 'admin-' + projectId
  const existing = getApps().find((app) => app.name === name)
  if (existing) return existing
  if (emulator || serverEnv('VERCEL') !== '1') return initializeApp({ projectId }, name)
  const { serviceAccountId, credential, auth } = workloadIdentity(projectId)
  const app = initializeApp({ projectId, serviceAccountId, credential }, name)
  federatedClients.set(app, auth)
  return app
}
