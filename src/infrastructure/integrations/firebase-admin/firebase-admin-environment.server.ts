import { serverEnv } from '../../../environments/environment-server.server.ts'
import {
  emulatorProject,
  isLoopbackEmulator,
} from '../../../environments/environment-emulator.config.ts'

/** Resolve the complete provider target before obtaining a privileged SDK client.
 * Optional integrations remain independent; partial emulator wiring is never a cloud fallback.
 */
export function firebaseServerEnvironment() {
  const auth = serverEnv('FIREBASE_AUTH_EMULATOR_HOST')
  const firestore = serverEnv('FIRESTORE_EMULATOR_HOST')
  const storage = serverEnv('FIREBASE_STORAGE_EMULATOR_HOST')
  const deployed = serverEnv('VERCEL') === '1'
  if ([auth, firestore, storage].some((value) => value !== undefined)) {
    if (deployed || serverEnv('VERCEL_ENV') === 'production')
      throw Error('部署環境禁止連接 Firebase Emulator')
    if (!isLoopbackEmulator(auth) || !isLoopbackEmulator(firestore) || !isLoopbackEmulator(storage))
      throw Error('Firebase Auth、Firestore、Storage 模擬器必須同時使用有效 loopback 位址')
    return {
      mode: 'emulator' as const,
      projectId: emulatorProject,
      auth,
      firestore,
      storage,
      bucket: emulatorProject + '.appspot.com',
    }
  }
  const projectId = serverEnv('FIREBASE_PROJECT_ID') ?? 'app-line-mini'
  if (!projectId.trim() || projectId === emulatorProject || projectId !== projectId.trim())
    throw Error('Firebase 雲端專案設定無效')
  const bucket = serverEnv('FIREBASE_STORAGE_BUCKET') || projectId + '.firebasestorage.app'
  if (deployed) {
    const provider = serverEnv('GCP_WORKLOAD_IDENTITY_PROVIDER')
    const serviceAccountId = serverEnv('GCP_SERVICE_ACCOUNT_EMAIL')
    if (!provider?.trim() || !serviceAccountId?.trim())
      throw Error('Vercel 缺少 Google 服務帳戶聯合身分設定')
    return { mode: 'federated' as const, projectId, bucket, provider, serviceAccountId }
  }
  return { mode: 'ambient' as const, projectId, bucket }
}
