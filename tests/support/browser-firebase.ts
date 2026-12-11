import { expect, test as base, type APIRequestContext, type Page } from '@playwright/test'
import { emulatorIdToken } from './firebase-auth.ts'
import { mockScopeKey, scopedMockIdentities } from '../../mocks/config/mock-values.ts'

export async function loginWithLine(request: APIRequestContext, origin: string, token: string) {
  const headers = { origin }
  const exchange = await request.post(origin + '/api/firebase-token', {
    headers,
    data: { idToken: token },
  })
  expect(exchange.status()).toBe(200)
  const { customToken } = await exchange.json()
  const { idToken, uid } = await emulatorIdToken(customToken)
  const session = await request.post(origin + '/api/firebase-session', {
    headers,
    data: { idToken },
  })
  expect(session.status()).toBe(204)
  return uid
}

export async function readAccountId(request: APIRequestContext, origin: string) {
  const response = await request.post(origin + '/api/account/read-account', {
    headers: { origin },
    data: {},
  })
  expect(response.status()).toBe(200)
  return String((await response.json()).account.id)
}

export async function loginThroughWorkspace(page: Page, url: string, identity = 'Local developer') {
  await page.goto(url)
  await page.getByLabel('本機模擬的 LINE 使用者').selectOption({ label: identity })
  const origin = new URL(url).origin
  const [session] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url() === origin + '/api/firebase-session' &&
        response.request().method() === 'POST',
    ),
    page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click(),
  ])
  expect(session.status()).toBe(204)
  await readAccountId(page.request, origin)
}

/** Opt in only when the journey owns its mutable resources and does not touch global state. */
export const scopedTest = base.extend<{
  actorScope: ReturnType<typeof scopedMockIdentities>
  scope: string
}>({
  scope: async ({}, use) => {
    await use(crypto.randomUUID().replaceAll('-', '').slice(0, 31))
  },
  actorScope: async ({ scope }, use) => {
    await use(scopedMockIdentities(scope))
  },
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
