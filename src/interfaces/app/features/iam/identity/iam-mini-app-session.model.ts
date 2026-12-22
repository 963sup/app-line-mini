import { firebaseSessionPath } from '../../../../../contexts/governance/contracts/iam-client.api'
import { requestOk } from '../../../../../infrastructure/http/request/http-json-client.browser'
import { getLocale } from '@/interfaces/app/i18n/generated/runtime.js'
import { applyAccountLocale, applyLineLocale } from '@/interfaces/app/i18n/i18n-locale.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { MiniAppAccount } from '../../../../../contexts/governance/contracts/iam-client.api'
import { isInterfaceLocale } from '../../../../../contexts/platform/contracts/preference-client.api'
import { isTelegramLaunch, signedOut, takeLineLaunch } from '../launch/iam-launch.entry'
import {
  miniAppSdk,
  needsLineGesture,
} from '../../../../../infrastructure/integrations/line/mini-app/line-initialize.protocol'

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

export function resumeMiniAppLogin() {
  sessionStorage.removeItem(signedOut)
}

async function clearPlatformSession(idToken?: string) {
  await requestOk(firebaseSessionPath, {
    method: 'DELETE',
    headers: idToken ? { 'x-session-scope': 'all', authorization: 'Bearer ' + idToken } : undefined,
  })
}

export async function signOutMiniApp(allDevices = false) {
  const { auth, signOut } = await restoreAuth()
  const user = auth.currentUser
  const token = allDevices ? await user?.getIdToken() : undefined
  if (allDevices && (!token || auth.currentUser !== user)) throw Error(m.sign_in_again())
  await clearPlatformSession(token)
  if (auth.currentUser !== user) return
  sessionStorage.setItem(signedOut, 'true')
  if (__FIREBASE_LOCAL__) {
    const { clearMockLogin } =
      await import('../../../../../../mocks/line/mini-app/line-init-mock.mock')
    clearMockLogin()
  }
  await signOut(auth)
}

function postSession(body: { resume: true } | { idToken: string }) {
  return fetch(firebaseSessionPath, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function restoreAuth() {
  const client =
    await import('../../../../../infrastructure/integrations/firebase/client/auth/firebase-auth.browser')
  const auth = client.firebaseAuth()
  auth.languageCode = getLocale()
  await auth.authStateReady()
  return { auth, signOut: client.signOut }
}

type PlatformSession =
  | ReturnType<typeof authenticated>
  | { state: 'login' | 'signed-out' | 'expired' }

export async function readPlatformSession(establish = false): Promise<PlatformSession> {
  const [{ auth, signOut }, probe] = await Promise.all([
    restoreAuth(),
    establish ? undefined : postSession({ resume: true }),
  ])
  if (probe && !probe.ok) throw probe
  const user = auth.currentUser
  if (!user) {
    if (probe?.headers.has('x-session-present') || establish) await clearPlatformSession()
    return { state: sessionStorage.getItem(signedOut) ? 'signed-out' : 'login' } as const
  }
  const current = () => auth.currentUser === user
  let session = probe
  if (!session || session.headers.get('x-session-uid') !== encodeURIComponent(user.uid)) {
    const idToken = await user.getIdToken()
    if (!current()) return readPlatformSession()
    session = await postSession({ idToken })
  }
  if (!current()) return readPlatformSession()
  if (session.status === 401) {
    await signOut(auth)
    await clearPlatformSession()
    return { state: 'expired' } as const
  }
  if (!session.ok) throw session
  const preferred = session.headers.get('x-account-interface-locale')
  const hasAccountLocale = isInterfaceLocale(preferred)
  if (hasAccountLocale) await applyAccountLocale(preferred)
  if (!current()) return readPlatformSession()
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
  const [launch, current] = await Promise.all([takeLineLaunch(), readPlatformSession()])
  if (current.state !== 'login' || isTelegramLaunch()) return current
  if (!launch && (await needsLineGesture())) return current
  const [sdk, { exchangeLineLogin }] = await Promise.all([
    launch ?? miniAppSdk(),
    import('./iam-exchange-line-login.model'),
  ])
  const exchange = await exchangeLineLogin(sdk, registerWithReferral)
  if (exchange.state !== 'established') return exchange
  const session = await readPlatformSession(true)
  if (
    session.state === 'authenticated' &&
    !session.hasAccountLocale &&
    sdk.isInClient() &&
    !__FIREBASE_LOCAL__
  ) {
    // The language hint is optional and must not revoke a confirmed Firebase session.
    try {
      await applyLineLocale(sdk.getAppLanguage())
    } catch {
      console.warn('LINE language hint unavailable')
    }
  }
  return session
}

/** 使用者確認後重新取得登入憑證，再提交推薦註冊。 */
export const acceptReferral = (referral: string) => authenticate(referral)

let pending: ReturnType<typeof authenticate> | undefined
export function miniAppSession() {
  if (pending) return pending
  performance.mark('mini-app:session-start')
  return (pending = authenticate().finally(() => {
    performance.mark('mini-app:session-settled')
    pending = undefined
  }))
}
