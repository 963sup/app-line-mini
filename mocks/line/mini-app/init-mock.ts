import type { Liff } from '@line/liff'
import { LiffMockPlugin, type LiffMockApi } from '@line/liff-mock'
import { mockIdentities } from '../../config/mock-values'

const loginKey = 'line-mock.subject'

export function clearMockLogin() {
  sessionStorage.removeItem(loginKey)
}

export function completeMockLogin(subject: string) {
  sessionStorage.setItem(loginKey, subject)
  window.location.reload()
}

export async function initMock(sdk: Liff) {
  sdk.use(new LiffMockPlugin())
  const config = { liffId: 'local-liff', mock: true }
  await sdk.init(config)
  const identity = mockIdentities.find((user) => user.subject === sessionStorage.getItem(loginKey))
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
