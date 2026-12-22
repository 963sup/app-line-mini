import { getAuth } from 'firebase-admin/auth'
import { adminApp } from '../firebase-admin-app.server.ts'

function isRejectedFirebaseCredential(error: unknown) {
  return (
    error instanceof Error &&
    'code' in error &&
    [
      'auth/argument-error',
      'auth/invalid-id-token',
      'auth/id-token-expired',
      'auth/id-token-revoked',
      'auth/invalid-session-cookie',
      'auth/session-cookie-expired',
      'auth/session-cookie-revoked',
      'auth/user-disabled',
      'auth/user-not-found',
    ].includes(String(error.code))
  )
}

function rejectedCredential(error: unknown) {
  if (isRejectedFirebaseCredential(error)) return undefined
  throw error
}

export function verifyFirebaseIdToken(idToken: string) {
  return getAuth(adminApp()).verifyIdToken(idToken, true).catch(rejectedCredential)
}

export function verifyFirebaseSessionCookie(value: string) {
  return getAuth(adminApp()).verifySessionCookie(value, true).catch(rejectedCredential)
}

export function createFirebaseSessionCookie(idToken: string, expiresIn: number) {
  return getAuth(adminApp()).createSessionCookie(idToken, { expiresIn }).catch(rejectedCredential)
}

export async function firebaseSecondFactorEnrolled(uid: string) {
  const user = await getAuth(adminApp()).getUser(uid)
  return (user.multiFactor?.enrolledFactors.length ?? 0) > 0
}

export async function isFirebaseUserEnabled(uid: string) {
  try {
    return !(await getAuth(adminApp()).getUser(uid)).disabled
  } catch (error) {
    if ((error as { code?: string }).code === 'auth/user-not-found') return false
    throw error
  }
}

export function createFirebaseCustomToken(uid: string) {
  return getAuth(adminApp()).createCustomToken(uid)
}

export async function ensureFirebaseUser(uid: string) {
  try {
    await getAuth(adminApp()).createUser({ uid })
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/uid-already-exists') throw error
  }
}

export async function deleteFirebaseUser(uid: string) {
  try {
    await getAuth(adminApp()).deleteUser(uid)
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/user-not-found') throw error
  }
}

/** Firebase compares auth_time with a seconds-resolution cutoff. */
export async function revokeFirebaseSessions(uid: string, authenticatedAt: number) {
  const wait = (authenticatedAt + 1) * 1000 - Date.now()
  if (wait > 1000) throw new Error('Firebase authentication time is in the future')
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
  await getAuth(adminApp()).revokeRefreshTokens(uid)
}
