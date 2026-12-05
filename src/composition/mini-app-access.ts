import type { MiniAppAccount } from '../contexts/iam/contracts/index'
import { initializeLiff } from '../integrations/line/mini-app/liff'
import { sessionFromLiff } from '../integrations/line/mini-app/liff-login-state'

/** Run after hydration, before changing the LIFF callback URL. */
export async function miniAppSdk() {
  const id = import.meta.env.VITE_LIFF_ID
  const mockLine = __LINE_LOCAL_MOCK__ || __FIREBASE_LOCAL__
  if (!mockLine && !id) return undefined
  return initializeLiff(async (sdk) => {
    if (mockLine) {
      const { initMock } = await import('../../mocks/line/mini-app/init-mock')
      await initMock(sdk)
    } else {
      await sdk.init({ liffId: id, withLoginOnExternalBrowser: true })
    }
  })
}

function authenticated(user: { id: string; name: string; image?: string | null }): {
  state: 'authenticated'
  account: MiniAppAccount
} {
  return {
    state: 'authenticated',
    account: { id: user.id, displayName: user.name, pictureUrl: user.image || undefined },
  }
}

const signedOut = 'workspace.signed-out'

export function resumeMiniAppLogin() {
  sessionStorage.removeItem(signedOut)
}

async function clearPlatformSession() {
  const response = await fetch('/api/firebase-session', { method: 'DELETE' })
  if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`.trim())
}

export async function signOutMiniApp() {
  sessionStorage.setItem(signedOut, 'true')
  if (__FIREBASE_LOCAL__) {
    const { clearMockLogin } = await import('../../mocks/line/mini-app/init-mock')
    clearMockLogin()
  }
  await clearPlatformSession()
  const { firebaseAuth, signOut } = await import('../integrations/firebase/client/auth')
  await signOut(firebaseAuth())
}

export async function readPlatformSession() {
  const { firebaseAuth, signOut } = await import('../integrations/firebase/client/auth')
  const auth = firebaseAuth()
  await auth.authStateReady()
  const user = auth.currentUser
  if (!user) {
    await clearPlatformSession()
    return { state: sessionStorage.getItem(signedOut) ? 'signed-out' : 'login' } as const
  }
  const session = await fetch('/api/firebase-session', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idToken: await user.getIdToken() }),
  })
  if (session.status === 401) {
    await signOut(auth)
    await clearPlatformSession()
    return { state: 'expired' } as const
  }
  if (!session.ok) throw new Error(`HTTP ${session.status} ${session.statusText}`.trim())
  return authenticated({
    id: user.uid,
    name: decodeURIComponent(session.headers.get('x-account-display-name') ?? '') || 'LINE 使用者',
    image: user.photoURL,
  })
}

async function authenticate() {
  const current = await readPlatformSession()
  if (current.state !== 'login') return current
  const sdk = await miniAppSdk()
  if (!sdk) return { state: 'unconfigured' } as const
  const identity = await sessionFromLiff(sdk)
  if (identity.state !== 'authenticated') return { state: identity.state }
  const response = await fetch('/api/firebase-token', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idToken: identity.idToken }),
  })
  if (!response.ok) {
    const body = response.headers.get('content-type')?.includes('application/json')
      ? await response.json().catch(() => null)
      : null
    const error = new Error([`HTTP ${response.status}`, response.statusText, typeof body?.error === 'string' && body.error].filter(Boolean).join(' '))
    if (response.status === 401 && !__LINE_LOCAL_MOCK__ && !__FIREBASE_LOCAL__ && !sdk.isInClient()) {
      return { state: 'error', message: String(error), recover: async () => {
        if (sdk.isLoggedIn()) sdk.logout()
        sdk.login()
      } } as const
    }
    throw error
  }
  const { customToken } = await response.json()
  if (typeof customToken !== 'string' || !customToken)
    throw new Error('Missing customToken in firebase-token response')
  const { firebaseAuth, signInWithCustomToken } =
    await import('../integrations/firebase/client/auth')
  await signInWithCustomToken(firebaseAuth(), customToken)
  return readPlatformSession()
}

let pending: ReturnType<typeof authenticate> | undefined
export function miniAppSession() {
  return (pending ??= authenticate().finally(() => {
    pending = undefined
  }))
}
