import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { mockScopeKey } from '../../mocks/config/config-mock-values.mock.ts'

export const accountMenu = /^(Account menu|帳戶選單)$/
export async function login(page: Page, label: string, scope?: string) {
  if (scope)
    await page.addInitScript(({ key, value }) => sessionStorage.setItem(key, value), {
      key: mockScopeKey,
      value: scope,
    })
  await page.goto('/home')
  await page.getByRole('combobox', { name: '本機模擬的 LINE 使用者' }).selectOption({ label })
  await page.getByRole('button', { name: '使用 LINE 登入' }).click()
  await expect(page.getByRole('button', { name: accountMenu })).toBeVisible()
  return sessionUid(page)
}
export async function sessionUid(page: Page) {
  const uid = await page.evaluate(async () =>
    (
      await fetch('/api/firebase-session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"resume":true}',
      })
    ).headers.get('x-session-uid'),
  )
  if (!uid) throw Error('No server session')
  return decodeURIComponent(uid)
}
export async function api(page: Page, path: string, data?: object, method = 'POST') {
  const response = await page.request.fetch(path, {
    method: data ? method : 'GET',
    data,
    headers: { origin: 'http://127.0.0.1:15873' },
  })
  return { code: response.status(), body: await response.json() }
}

export async function repositoryOwnerName(subject: string, organizationId?: string) {
  const { readManagedUsername, changeUsernameForActor } =
    await import('../../src/bootstrap/operations/account/username/account-username.server.ts')
  const target = organizationId
    ? { kind: 'Organization' as const, id: organizationId }
    : { kind: 'User' as const, id: subject }
  const current = await readManagedUsername({ subject }, { subject, target })
  if (current.status === 'current') return current.username
  if (current.status !== 'unassigned') throw Error('Cannot claim login: ' + current.status)
  const username = 'owner-' + crypto.randomUUID().slice(0, 8)
  const claim = await changeUsernameForActor(
    { subject },
    { subject, target, username, expectedVersion: 0, requestId: crypto.randomUUID() },
  )
  expect(claim.status).toBe('ok')
  return username
}
