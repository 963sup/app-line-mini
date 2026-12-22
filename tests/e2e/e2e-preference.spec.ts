import { expect, test } from '@playwright/test'
import { api, callOperation, login } from './e2e-actors.fixture'
import { register } from './e2e-registration.fixture'

test('private language survives session resume and rejects a stale account', async ({
  page,
  request,
}) => {
  const { scope, actor } = await register(request)
  const uid = await login(page, actor.name, scope)
  await expect(callOperation(page, 'erase', { confirm: true })).rejects.toThrow()
  expect(
    await callOperation(page, 'erase', { confirm: true, expectedSubject: 'other-account' }),
  ).toMatchObject({ status: 'forbidden' })
  await page.goto('/profile?tab=settings')
  const eraseButton = /^(Delete my account|刪除我的帳戶)$/
  await page.getByRole('button', { name: eraseButton }).click()
  const dialog = page.getByRole('alertdialog')
  const confirm = dialog.getByRole('button', { name: eraseButton })
  await expect(confirm).toBeDisabled()
  await dialog.getByRole('textbox').fill('DELETE')
  await expect(confirm).toBeEnabled()
  await dialog.getByRole('button', { name: /^(Cancel|取消)$/ }).click()
  await expect(dialog).toBeHidden()
  const own = await callOperation(page, 'self', {})
  expect(own.status).toBe('ok')
  await page.goto('/profile')
  await expect(
    page.locator('time').filter({ hasText: /^(帳戶建立於|Account created) / }),
  ).toHaveAttribute('datetime', own.account.createdAt)
  const choose = (expectedSubject: string, locale: string) =>
    callOperation(page, 'locale', { action: 'set-interface-locale', expectedSubject, locale })
  const resume = async () => {
    const response = await page.request.post('/api/firebase-session', {
      headers: { origin: 'http://127.0.0.1:15873' },
      data: { resume: true },
    })
    expect(response.status()).toBe(204)
    expect(response.headers()['x-session-uid']).toBe(encodeURIComponent(uid))
    return response.headers()['x-account-interface-locale']
  }
  expect(await resume()).toBeUndefined()
  expect(
    (
      await api(
        page,
        '/api/user/',
        { action: 'set-interface-locale', expectedSubject: uid, locale: 'en' },
        'PATCH',
      )
    ).code,
  ).toBe(400)
  expect(await api(page, '/api/user/', { name: 'Profile', bio: 'Notes' }, 'PATCH')).toMatchObject({
    code: 200,
    body: { id: uid, name: 'Profile', bio: 'Notes', created_at: own.account.createdAt },
  })
  expect((await api(page, '/api/user/')).body).toMatchObject({
    id: uid,
    name: 'Profile',
    bio: 'Notes',
    created_at: own.account.createdAt,
    updated_at: expect.any(String),
    followers: expect.any(Number),
    following: expect.any(Number),
    public_gists: expect.any(Number),
    private_gists: expect.any(Number),
    owned_private_repos: expect.any(Number),
    collaborators: expect.any(Number),
    total_private_repos: expect.any(Number),
    public_repos: expect.any(Number),
  })
  expect(await choose(uid, 'en')).toMatchObject({ status: 'ok' })
  await page.reload()
  expect(await resume()).toBe('en')
  expect((await choose('other-account', 'zh-TW')).status).toBe('forbidden')
  expect(await resume()).toBe('en')
  expect(await choose(uid, 'zh-TW')).toMatchObject({ status: 'ok' })
  expect(await resume()).toBe('zh-TW')
})
