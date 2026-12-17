import { test as base, expect } from '@playwright/test'
import type { APIRequestContext, BrowserContext, Page } from '@playwright/test'
import { emulatorIdToken } from './firebase-auth.ts'
import {
  mockChannelId,
  mockLoginSubjectKey,
  mockScopeKey,
  scopedMockIdentities,
  scopedMockIdentity,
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
  return loginOnCurrentPage(page, identity)
}

/** Sign in without discarding the guest page or its pending deep link. */
export async function loginOnCurrentPage(page: Page, identity: string) {
  const origin = new URL(page.url()).origin
  await page.getByLabel('本機模擬的 LINE 使用者').selectOption({ label: identity })
  const authOrigin = 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST
  async function expectPostResponse(target: string, status: number, stage: string) {
    const response = await page.waitForResponse((received) => {
      const url = new URL(received.url())
      return url.origin + url.pathname === target && received.request().method() === 'POST'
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
  const { lineIdentity } =
    await import('../../src/bootstrap/operations/account/line-identity.server.ts')
  return Promise.all(
    scopedMockIdentities(scope).map(async (identity) => ({
      ...identity,
      accountId: await lineIdentity.registerVerifiedLineIdentity(
        mockChannelId,
        identity.subject,
        identity.name,
      ),
    })),
  )
}

/** Open the target page with an isolated LIFF identity, without retesting the local login picker.
 * The real application must still exchange LINE and Firebase credentials and establish its session.
 * Use only for fresh scoped browser contexts, never for authentication or logout journeys.
 */
export async function openScopedPage(
  page: Page,
  url: string,
  actor: Awaited<ReturnType<typeof provisionScopedActors>>[number],
) {
  if (!scopedMockIdentity(actor.subject)) throw new Error('Expected a scoped LINE actor')
  const origin = new URL(url).origin
  await page.addInitScript(
    ({ origin: inputOrigin, key, subject }) => {
      // Do not restore the mock identity after a subsequent logout or reload.
      const initialized = key + '.test-initialized'
      if (location.origin !== inputOrigin || sessionStorage.getItem(initialized)) return
      sessionStorage.setItem(initialized, '1')
      sessionStorage.setItem(key, subject)
    },
    { origin, key: mockLoginSubjectKey, subject: actor.subject },
  )
  const [session] = await Promise.all([
    page.waitForResponse((response) => {
      const target = new URL(response.url())
      return (
        target.origin === origin &&
        target.pathname === '/api/firebase-session' &&
        response.request().method() === 'POST'
      )
    }),
    page.goto(url),
  ])
  expect(session.status(), '建立 scoped Firebase session').toBe(204)
  expect(await readAccountId(page.request, origin)).toBe(actor.accountId)
}

/** After the initial directory is visible, exercise its real access listener before
 * measuring requests within one authorization scope. Use only a test-owned emulator account.
 */
export async function refreshScopedAccess(page: Page, ownerId: string) {
  const { adminFirestore } =
    await import('../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts')
  const { FieldValue } = await import('firebase-admin/firestore')
  await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/account/list-my-accounts' && response.ok(),
    ),
    adminFirestore()
      .collection('workspaceAccessChanges')
      .doc(ownerId)
      .set({ changedAt: FieldValue.serverTimestamp() }),
  ])
}

/** Attach the same synthetic identity namespace to a manually created browser context.
 * Call before creating pages; unlike browser cookies, this scope is not inherited across contexts.
 */
export async function scopeBrowserContext(context: BrowserContext, url: string, scope: string) {
  // Validate the namespace before injecting it into the local LIFF mock.
  scopedMockIdentities(scope)
  await context.addInitScript(
    ({ key, value, origin }) => {
      if (location.origin === origin) sessionStorage.setItem(key, value)
    },
    { key: mockScopeKey, value: scope, origin: new URL(url).origin },
  )
}

/** Opt in only when the journey owns its mutable resources and does not touch global state. */
export const scopedTest = base.extend<{
  actorScope: Awaited<ReturnType<typeof provisionScopedActors>>
  scope: string
}>({
  scope: async ({ baseURL: _baseURL }, use) => {
    await use(crypto.randomUUID().replaceAll('-', '').slice(0, 28))
  },
  actorScope: [
    async ({ scope }, use) => {
      await use(await provisionScopedActors(scope))
    },
    { auto: true },
  ],
  context: async ({ context, scope, baseURL }, use) => {
    await scopeBrowserContext(context, baseURL!, scope)
    await use(context)
  },
})
