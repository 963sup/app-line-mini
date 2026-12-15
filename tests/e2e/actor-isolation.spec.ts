import { expect } from '@playwright/test'
import {
  loginThroughWorkspace,
  loginWithLine,
  provisionScopedActors,
  readAccountId,
  scopedTest as test,
} from '../support/browser-firebase.ts'

test(
  '獨立 LINE fixture 經正式登入隔離 Actor 及個人資源',
  { tag: '@isolated' },
  async ({ page, request, baseURL, actorScope }) => {
    test.slow()
    const origin = new URL(baseURL!).origin
    const headers = { origin }
    const developer = await loginThroughWorkspace(page, origin)
    expect(developer).toBe(actorScope[0]!.accountId)
    const sameActor = await loginWithLine(request, origin, actorScope[0]!.token)
    expect(sameActor).toBe(developer)
    const owner = await loginWithLine(request, origin, actorScope[1]!.token)
    expect(owner).toBe(actorScope[1]!.accountId)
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

    const [outside] = await provisionScopedActors(
      crypto.randomUUID().replaceAll('-', '').slice(0, 28),
    )
    expect(await loginWithLine(request, origin, outside!.token)).toBe(outside!.accountId)
    expect(outside!.accountId).not.toBe(developer)
    const denied = await request.get(path)
    if (denied.ok()) {
      expect((await denied.json()).repositories).not.toContainEqual(
        expect.objectContaining({ id: repository.id }),
      )
    } else expect([403, 404]).toContain(denied.status())

    await page.reload()
    expect(await readAccountId(page.request, origin)).toBe(developer)
  },
)
