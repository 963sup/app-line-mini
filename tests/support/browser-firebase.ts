import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { emulatorIdToken } from './firebase-auth.ts'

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
