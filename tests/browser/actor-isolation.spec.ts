import { expect } from '@playwright/test'
import { scopedMockIdentities } from '../../mocks/config/mock-values.ts'
import {
  loginThroughWorkspace,
  loginWithLine,
  readAccountId,
  scopedTest as test,
} from '../support/browser-firebase.ts'

test('獨立 LINE fixture 經正式登入隔離 Actor 及個人資源', async ({
  page,
  request,
  baseURL,
  actorScope,
}) => {
  test.slow()
  const origin = new URL(baseURL!).origin
  const headers = { origin }
  await loginThroughWorkspace(page, origin)
  const developer = await readAccountId(page.request, origin)
  const sameActor = await loginWithLine(request, origin, actorScope[0]!.token)
  expect(sameActor).toBe(developer)
  const owner = await loginWithLine(request, origin, actorScope[1]!.token)
  expect(owner).not.toBe(developer)

  const created = await page.request.post('/api/repository/', {
    headers,
    data: { ownerId: developer, name: 'isolated-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const path = '/api/repository/?' + new URLSearchParams({ ownerId: developer })
  expect((await (await page.request.get(path)).json()).repositories).toContainEqual(
    expect.objectContaining({ id: repository.id }),
  )

  const outside = scopedMockIdentities(crypto.randomUUID().replaceAll('-', '').slice(0, 28))
  expect(await loginWithLine(request, origin, outside[0]!.token)).not.toBe(developer)
  const denied = await request.get(path)
  if (denied.ok()) {
    expect((await denied.json()).repositories).not.toContainEqual(
      expect.objectContaining({ id: repository.id }),
    )
  } else expect([403, 404]).toContain(denied.status())

  await page.reload()
  expect(await readAccountId(page.request, origin)).toBe(developer)
})
