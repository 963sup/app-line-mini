import { expect, test } from '@playwright/test'
import { api, login } from './e2e-actors.fixture'
import { register } from './e2e-registration.fixture'

test('private language survives session resume and rejects a stale account', async ({
  page,
  request,
}) => {
  const { scope, actor } = await register(request)
  const uid = await login(page, actor.name, scope)
  const choose = (expectedSubject: string, locale: string) =>
    api(
      page,
      '/api/account/locale',
      { action: 'set-interface-locale', expectedSubject, locale },
      'PATCH',
    )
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
    body: { user: { name: 'Profile' } },
  })
  expect(await choose(uid, 'en')).toMatchObject({ code: 200, body: { status: 'ok' } })
  await page.reload()
  expect(await resume()).toBe('en')
  expect((await choose('other-account', 'zh-TW')).body.status).toBe('forbidden')
  expect(await resume()).toBe('en')
  expect(await choose(uid, 'zh-TW')).toMatchObject({ code: 200, body: { status: 'ok' } })
  expect(await resume()).toBe('zh-TW')
})
