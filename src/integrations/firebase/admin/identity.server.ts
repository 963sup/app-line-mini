import { createHash, randomUUID } from 'node:crypto'
import { getApps, initializeApp } from 'firebase-admin/app'
import { Firestore, getFirestore } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'

import { getVercelOidcToken } from '@vercel/oidc'
import { GoogleAuth, IdentityPoolClient } from 'google-auth-library'

let federatedStore: Firestore | undefined

export function identityApp() {
  const emulator = process.env.FIRESTORE_EMULATOR_HOST
  const authEmulator = process.env.FIREBASE_AUTH_EMULATOR_HOST
  if (emulator && emulator !== '127.0.0.1:8080') throw new Error('非預期的身分模擬器位置')
  if (
    Boolean(emulator) !== Boolean(authEmulator) ||
    (authEmulator && authEmulator !== '127.0.0.1:9099')
  )
    throw new Error('Firebase 身分與資料模擬器必須同時使用')
  const projectId = emulator ? 'demo-line-mini-app' : 'app-line-mini'
  const name = 'identity-' + projectId
  const existing = getApps().find((app) => app.name === name)
  if (existing) return existing
  if (emulator || process.env.VERCEL !== '1') return initializeApp({ projectId }, name)
  const provider = process.env.GCP_WORKLOAD_IDENTITY_PROVIDER
  const serviceAccountId = process.env.GCP_SERVICE_ACCOUNT_EMAIL
  if (!provider || !serviceAccountId) throw new Error('Vercel 缺少 Google 服務帳戶聯合身分設定')
  const authClient = new IdentityPoolClient({
    audience: '//iam.googleapis.com/' + provider,
    subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
    token_url: 'https://sts.googleapis.com/v1/token',
    service_account_impersonation_url:
      'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' +
      serviceAccountId +
      ':generateAccessToken',
    subject_token_supplier: { getSubjectToken: () => getVercelOidcToken() },
  })
  const credential = {
    async getAccessToken() {
      const { token } = await authClient.getAccessToken()
      const expiry = authClient.credentials.expiry_date
      if (!token || !expiry) throw new Error('Google 聯合身分未取得有效存取權杖')
      return { access_token: token, expires_in: Math.floor((expiry - Date.now()) / 1000) }
    },
  }
  federatedStore = new Firestore({ projectId, auth: new GoogleAuth({ projectId, authClient }) })
  return initializeApp({ projectId, serviceAccountId, credential }, name)
}

export function identityFirestore() {
  const app = identityApp()
  return federatedStore ?? getFirestore(app)
}

function lineBindingId(channelId: string, subject: string) {
  if (!channelId || !/^U[0-9a-f]{32}$/i.test(subject)) throw new Error('無效的 LINE 身分')
  return createHash('sha256')
    .update(JSON.stringify([channelId, subject]))
    .digest('hex')
}

export async function uidForRegisteredLineUser(channelId: string, subject: string) {
  const db = identityFirestore()
  const binding = await db.collection('lineIdentities').doc(lineBindingId(channelId, subject)).get()
  const uid = binding.get('uid')
  if (typeof uid !== 'string') return undefined
  const profile = await db.collection('users').doc(uid).get()
  if (!profile.exists) return undefined
  try {
    return (await getAuth(identityApp()).getUser(uid)).disabled ? undefined : uid
  } catch (error) {
    if ((error as { code?: string }).code === 'auth/user-not-found') return undefined
    throw error
  }
}

export async function tokenForRegisteredLineUser(channelId: string, subject: string) {
  const uid = await uidForRegisteredLineUser(channelId, subject)
  return uid ? getAuth(identityApp()).createCustomToken(uid) : undefined
}

export function rejectedFirebaseCredential(error: unknown) {
  return error instanceof Error && 'code' in error && [
    'auth/argument-error', 'auth/invalid-id-token', 'auth/id-token-expired',
    'auth/id-token-revoked', 'auth/invalid-session-cookie', 'auth/session-cookie-expired',
    'auth/session-cookie-revoked', 'auth/user-disabled', 'auth/user-not-found',
  ].includes(String(error.code))
}

export async function verifiedFirebaseUid(idToken: string) {
  if (!idToken || idToken.length > 8192) return undefined
  const auth = getAuth(identityApp())
  const decoded = await auth.verifyIdToken(idToken, true).catch(error => {
    if (rejectedFirebaseCredential(error)) return undefined
    throw error
  })
  if (!decoded) return undefined
  return (await identityFirestore().collection('users').doc(decoded.uid).get()).exists
    ? decoded.uid
    : undefined
}

/** Called only after a trusted LINE event has verified its sender. */
export async function registerVerifiedLineIdentity(
  channelId: string,
  subject: string,
  displayName = 'LINE 使用者',
) {
  const db = identityFirestore()
  const bindingId = lineBindingId(channelId, subject)
  const binding = db.collection('lineIdentities').doc(bindingId)
  const candidate = 'line-' + randomUUID()
  const uid = await db.runTransaction(async (transaction) => {
    const registered = (await transaction.get(binding)).get('uid')
    if (typeof registered === 'string') return registered
    transaction.create(binding, { uid: candidate })
    transaction.create(db.collection('users').doc(candidate), {
      type: 'user',
      displayName,
      bindingId,
      createdAt: new Date(),
    })
    return candidate
  })
  const auth = getAuth(identityApp())
  try {
    await auth.createUser({ uid })
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/uid-already-exists') throw error
  }
  return uid
}
