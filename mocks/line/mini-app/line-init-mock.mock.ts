import type { Liff } from '@line/liff'
import { LiffMockPlugin } from '@line/liff-mock'
import type { LiffMockApi } from '@line/liff-mock'
import {
  mockIdentities,
  mockLoginSubjectKey,
  mockScopeKey,
  scopedMockIdentities,
} from '../../config/config-mock-values.mock'

export function browserMockIdentities() {
  const scope = typeof window === 'undefined' ? null : sessionStorage.getItem(mockScopeKey)
  return scope ? scopedMockIdentities(scope) : mockIdentities
}

export function clearMockLogin() {
  sessionStorage.removeItem(mockLoginSubjectKey)
}

export function completeMockLogin(subject: string) {
  sessionStorage.setItem(mockLoginSubjectKey, subject)
  window.location.reload()
}

export async function initMock(sdk: Liff) {
  sdk.use(new LiffMockPlugin())
  const config = { liffId: 'local-liff', mock: true }
  await sdk.init(config)
  const identity = browserMockIdentities().find(
    (user) => user.subject === sessionStorage.getItem(mockLoginSubjectKey),
  )
  if (identity) sdk.login()
  // LIFF installs the plugin API dynamically under its registered name.
  const { $mock } = sdk as Liff & { $mock: LiffMockApi }
  $mock.set((previous) => ({
    ...previous,
    isLoggedIn: Boolean(identity),
    ...(identity && {
      getIDToken: identity.token,
      getAccessToken: identity.accessToken,
      getProfile: { userId: identity.subject, displayName: identity.name },
    }),
  }))
}
