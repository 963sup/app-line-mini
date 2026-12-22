import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { callOperation, login } from './e2e-actors.fixture'

test('enterprise admission across separate owners and atomic transfer', async ({
  page,
  browser,
}) => {
  const peer = await browser.newPage()
  try {
    await login(page, 'Local owner')
    await login(peer, 'Local developer')
    const org = () => 'organization:' + randomUUID()
    const a = 'enterprise:' + randomUUID(),
      b = 'enterprise:' + randomUUID(),
      id = org(),
      child = org()
    const call = (input: object, actor = page) => callOperation(actor, 'owners', input)
    const ok = async (input: object, actor = page) => {
      const result = await call(input, actor)
      expect(result).toMatchObject({ status: 'ok' })
      return result
    }
    for (const accountId of [a, b]) {
      const organizationId = org()
      await ok({ action: 'create', accountId: organizationId, name: 'Seed' })
      await ok({ action: 'create', accountId, organizationId, name: 'Enterprise' })
    }
    const create = {
      action: 'create-in-enterprise',
      accountId: child,
      enterpriseId: a,
      name: 'Child',
    }
    expect((await call(create, peer)).status).toBe('forbidden')
    await ok(create)
    await ok(create)
    expect((await call({ ...create, enterpriseId: b })).status).toBe('conflict')
    await expect(call({ ...create, enterpriseId: child })).rejects.toThrow()
    await ok({ action: 'create', accountId: id, name: 'Existing' }, peer)
    const action = (operation: string, expectedVersion: number) => ({
      action: 'admission',
      enterpriseId: a,
      accountId: id,
      operation,
      expectedVersion,
    })
    await ok(action('invite', 1))
    expect((await call(action('confirm', 2))).status).toBe('conflict')
    await ok(action('resend', 2))
    const inspect = (accountId: string, actor = page) => ok({ action: 'inspect', accountId }, actor)
    expect((await inspect(id, peer)).ownership.affiliations).toMatchObject([
      { id: a, delivery: 2, operations: ['approve'] },
    ])
    expect((await call(action('approve', 3))).status).toBe('forbidden')
    await ok(action('approve', 3), peer)
    expect((await call(action('cancel', 4))).status).toBe('conflict')
    await ok(action('confirm', 4))
    expect((await call({ ...action('transfer', 5), sourceId: a, enterpriseId: a })).status).toBe(
      'invalid',
    )
    const move = { ...action('transfer', 5), sourceId: a, enterpriseId: b }
    expect((await call(move, peer)).status).toBe('forbidden')
    const race = await Promise.all([call(move), call(move)])
    expect(race.filter((r) => r.status === 'ok')).toHaveLength(1)
    expect(['forbidden', 'conflict']).toContain(race.find((r) => r.status !== 'ok')?.status)
    expect((await inspect(b)).ownership.affiliations).toContainEqual({
      id,
      version: 6,
      operations: ['transfer'],
    })
    expect(
      (await inspect(a)).ownership.affiliations.map((row: { id: string }) => row.id),
    ).toContain(child)
    expect(
      (await inspect(a)).ownership.affiliations.map((row: { id: string }) => row.id),
    ).not.toContain(id)
    const cancelled = org()
    await ok({ action: 'create', accountId: cancelled, name: 'Cancel' }, peer)
    await page.goto('/enterprises/' + a + '?workspace=' + a + '&section=organizations')
    const invite = page.getByRole('textbox', { name: /^(Organization ID|組織 ID)$/ })
    await invite.fill(cancelled)
    await page.getByRole('button', { name: /^(Invite organization|邀請組織)$/ }).click()
    const cancel = page.getByRole('button', { name: /^(Cancel invitation|取消邀請)$/ })
    await expect(cancel).toBeVisible()
    await cancel.click()
    await expect(cancel).toHaveCount(0)
    expect((await call({ ...action('approve', 2), accountId: cancelled }, peer)).status).toBe(
      'conflict',
    )
  } finally {
    await peer.close()
  }
})
