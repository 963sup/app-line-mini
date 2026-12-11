import { expect, test as base, type APIRequestContext, type Page } from '@playwright/test'
import { emulatorIdToken } from './firebase-auth.ts'
import {
  mockChannelId,
  mockScopeKey,
  scopedMockIdentities,
} from '../../mocks/config/mock-values.ts'

export async function loginWithLine(request: APIRequestContext, origin: string, token: string) {
  const headers = { origin }
  const exchange = await request.post(origin + '/api/firebase-token', {
    headers,
    data: { idToken: token },
  })
  expect(exchange.status(), 'LINE 憑證驗證與 Firebase custom token 交換').toBe(200)
  const { customToken } = await exchange.json()
  const { idToken, uid } = await emulatorIdToken(customToken)
  const session = await request.post(origin + '/api/firebase-session', {
    headers,
    data: { idToken },
  })
  expect(session.status(), '建立 Firebase 應用程式 session').toBe(204)
  return uid
}

export async function readAccountId(request: APIRequestContext, origin: string) {
  const response = await request.post(origin + '/api/account/read-account', {
    headers: { origin },
    data: {},
  })
  expect(response.status(), '使用 session 查閱登入帳戶').toBe(200)
  const id = (await response.json()).account.id
  expect(typeof id === 'string' && id.length > 0, '帳戶查閱應回傳有效識別').toBe(true)
  return id as string
}

export async function loginThroughWorkspace(page: Page, url: string, identity = 'Local developer') {
  await page.goto(url)
  await page.getByLabel('本機模擬的 LINE 使用者').selectOption({ label: identity })
  const origin = new URL(url).origin
  const authOrigin = 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST
  async function expectPostResponse(target: string, status: number, stage: string) {
    const response = await page.waitForResponse((response) => {
      const url = new URL(response.url())
      return url.origin + url.pathname === target && response.request().method() === 'POST'
    })
    expect(response.status(), stage).toBe(status)
  }
  await Promise.all([
    expectPostResponse(
      origin + '/api/firebase-token',
      200,
      'LINE 憑證驗證與 Firebase custom token 交換',
    ),
    expectPostResponse(
      authOrigin + '/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken',
      200,
      'Firebase Auth Emulator 接受 custom token',
    ),
    expectPostResponse(origin + '/api/firebase-session', 204, '建立 Firebase 應用程式 session'),
    page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click(),
  ])
  return readAccountId(page.request, origin)
}

export async function provisionScopedActors(scope: string) {
  await import('../../mocks/firebase/require-emulators.ts')
  const { registerVerifiedLineIdentity } =
    await import('../../src/infrastructure/persistence/account/firestore/line-identity.server.ts')
  return Promise.all(
    scopedMockIdentities(scope).map(async (identity) => ({
      ...identity,
      accountId: await registerVerifiedLineIdentity(mockChannelId, identity.subject, identity.name),
    })),
  )
}

/** Opt in only when the journey owns its mutable resources and does not touch global state. */
export const scopedTest = base.extend<{
  actorScope: Awaited<ReturnType<typeof provisionScopedActors>>
  scope: string
}>({
  scope: async ({}, use) => {
    await use(crypto.randomUUID().replaceAll('-', '').slice(0, 28))
  },
  actorScope: [
    async ({ scope }, use) => {
      await use(await provisionScopedActors(scope))
    },
    { auto: true },
  ],
  context: async ({ context, scope, baseURL }, use) => {
    await context.addInitScript(
      ({ key, value, origin }) => {
        if (location.origin === origin) sessionStorage.setItem(key, value)
      },
      { key: mockScopeKey, value: scope, origin: new URL(baseURL!).origin },
    )
    await use(context)
  },
})
