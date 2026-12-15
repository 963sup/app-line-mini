import { getLocale } from '@/app/i18n/generated/runtime.js'
import { applyAccountLocale, applyLineLocale } from '@/app/i18n/locale'
import * as m from '@/app/i18n/generated/messages.js'
import type { MiniAppAccount } from '../../../../contexts/iam/contracts/client'
import {
  hasLiffLaunchParameters,
  miniAppSdk,
} from '../../../../infrastructure/integrations/line/mini-app/initialize'
import { sessionFromLiff } from '../../../../infrastructure/integrations/line/mini-app/session'

function authenticated(
  user: { id: string; name: string; image?: string | null },
  hasAccountLocale: boolean,
): {
  state: 'authenticated'
  account: MiniAppAccount
  hasAccountLocale: boolean
} {
  return {
    state: 'authenticated',
    hasAccountLocale,
    account: { id: user.id, displayName: user.name, pictureUrl: user.image || undefined },
  }
}

const signedOut = 'workspace.signed-out'

export function resumeMiniAppLogin() {
  sessionStorage.removeItem(signedOut)
}

async function clearPlatformSession() {
  const response = await fetch('/api/firebase-session', { method: 'DELETE' })
  if (!response.ok) throw response
}

export async function signOutMiniApp() {
  sessionStorage.setItem(signedOut, 'true')
  if (__FIREBASE_LOCAL__) {
    const { clearMockLogin } = await import('../../../../../mocks/line/mini-app/init-mock')
    clearMockLogin()
  }
  await clearPlatformSession()
  const { firebaseAuth, signOut } =
    await import('../../../../infrastructure/integrations/firebase/client/auth/auth.browser')
  await signOut(firebaseAuth())
}

export async function readPlatformSession() {
  const { firebaseAuth, signOut } =
    await import('../../../../infrastructure/integrations/firebase/client/auth/auth.browser')
  const auth = firebaseAuth()
  auth.languageCode = getLocale()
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
  if (!session.ok) throw session
  const preferred = session.headers.get('x-account-interface-locale')
  const hasAccountLocale = preferred === 'zh-TW' || preferred === 'en'
  // A response for a previous Firebase actor cannot change the current device locale.
  const currentUid = () => auth.currentUser?.uid
  if (currentUid() === user.uid && hasAccountLocale) await applyAccountLocale(preferred)
  return authenticated(
    {
      id: user.uid,
      name:
        decodeURIComponent(session.headers.get('x-account-display-name') ?? '') || m.line_user(),
      image: user.photoURL,
    },
    hasAccountLocale,
  )
}

async function authenticate(registerWithReferral?: string) {
  const launch = hasLiffLaunchParameters(new URLSearchParams(window.location.search))
  if (launch && !sessionStorage.getItem(signedOut)) await miniAppSdk()
  const current = await readPlatformSession()
  if (current.state !== 'login') return current
  const sdk = await miniAppSdk()
  const identity = sessionFromLiff(sdk)
  if (identity.state !== 'authenticated') return { state: identity.state }
  const response = await fetch('/api/firebase-token', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idToken: identity.idToken, registerWithReferral }),
  })
  if (!response.ok) {
    const body = response.headers.get('content-type')?.includes('application/json')
      ? await response.json().catch(() => null)
      : null
    const referral = new URLSearchParams(window.location.search).get('ref')
    if (!registerWithReferral && response.status === 403 && body?.canRegister === true)
      return {
        state: 'registration',
        referral: referral && /^[a-zA-Z0-9_-]{1,128}$/.test(referral) ? referral : undefined,
      } as const
    const message = [
      m.line_identity_exchange_failed({ status: response.status }),
      response.statusText,
      typeof body?.error === 'string' && body.error,
    ]
      .filter(Boolean)
      .join(' ')
    if (response.status === 401 && !__FIREBASE_LOCAL__ && !sdk.isInClient()) {
      return {
        state: 'error',
        message,
        recover: () =>
          Promise.resolve().then(() => {
            if (sdk.isLoggedIn()) sdk.logout()
            sdk.login()
          }),
      } as const
    }
    return { state: 'error', message, recover: undefined } as const
  }
  const { customToken } = await response.json()
  if (typeof customToken !== 'string' || !customToken)
    throw new Error('Missing customToken in firebase-token response')
  const { firebaseAuth, signInWithCustomToken } =
    await import('../../../../infrastructure/integrations/firebase/client/auth/auth.browser')
  const auth = firebaseAuth()
  auth.languageCode = getLocale()
  await signInWithCustomToken(auth, customToken)
  const session = await readPlatformSession()
  if (
    session.state === 'authenticated' &&
    !session.hasAccountLocale &&
    sdk.isInClient() &&
    !__FIREBASE_LOCAL__
  ) {
    // The language hint is optional and must not revoke a confirmed Firebase session.
    try {
      await applyLineLocale(sdk.getAppLanguage())
    } catch (error) {
      console.warn('LINE language hint unavailable', error)
    }
  }
  return session
}

/** 使用者確認後重新取得登入憑證，再提交推薦註冊。 */
export const acceptReferral = (referral: string) => authenticate(referral)

let pending: ReturnType<typeof authenticate> | undefined
export function miniAppSession() {
  return (pending ??= authenticate().finally(() => {
    pending = undefined
  }))
}
