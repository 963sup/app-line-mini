import { firebaseTokenPath } from '../../../../../contexts/governance/contracts/iam-client.api'
import { registrationChatUrl } from '../../../../../infrastructure/integrations/line/mini-app/line-sharing.protocol'
import { getLocale } from '@/interfaces/app/i18n/generated/runtime.js'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { sessionFromLiff } from '../../../../../infrastructure/integrations/line/mini-app/line-session.protocol'
import type { miniAppSdk } from '../../../../../infrastructure/integrations/line/mini-app/line-initialize.protocol'

export async function exchangeLineLogin(
  sdk: Awaited<ReturnType<typeof miniAppSdk>>,
  registerWithReferral?: string,
) {
  const identity = sessionFromLiff(sdk)
  if (identity.state !== 'authenticated') return { state: identity.state }
  const response = await fetch(firebaseTokenPath, {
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
        chatUrl: registrationChatUrl(body.basicId),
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
    await import('../../../../../infrastructure/integrations/firebase/client/auth/firebase-auth.browser')
  const auth = firebaseAuth()
  auth.languageCode = getLocale()
  await signInWithCustomToken(auth, customToken)
  return { state: 'established' } as const
}
