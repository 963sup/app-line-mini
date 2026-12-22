import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import '../../mocks/firebase/firebase-require-emulators.mock.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { firestoreBudget } from '../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-budget.server.ts'
import { firestorePoints } from '../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-points.server.ts'
import { callOperation, login } from './e2e-actors.fixture'

test('retrying a reward after the HTTP response is lost spends the budget once', async ({
  page,
}) => {
  const owner = await login(page, 'Local owner')
  const organizationId = 'organization:' + randomUUID()
  const enterpriseId = 'enterprise:' + randomUUID()
  const create = async (accountId: string, parent?: string) => {
    const result = await callOperation(page, 'owners', {
      action: 'create',
      accountId,
      name: 'Finance' + randomUUID().slice(0, 8),
      ...(parent && { organizationId: parent }),
    })
    expect(result.status).toBe('ok')
  }
  await create(organizationId)
  await create(enterpriseId, organizationId)
  const unit = firestoreUnitOfWork()
  await unit.run(async (scope) => {
    await firestorePoints(scope, enterpriseId).createProgram({
      enterpriseId,
      name: 'Awards',
      createdAt: Date.now(),
      createdBy: owner,
    })
  })
  const open = async (view: string) => {
    await page.goto('/finance/' + view)
    const use = page.getByRole('button', { name: /使用此財務範圍|Use this finance scope/ })
    const form = page.locator('form').filter({ has: use })
    await form.locator('input').first().fill(enterpriseId)
    await form.locator('input').nth(1).fill('')
    await use.click()
  }
  await open('budget')
  await page.locator('[data-operation-id="finance.budget.create"]').click()
  const amount = page.locator('input[name="amount"]')
  await amount.fill('100')
  await page.locator('form').filter({ has: amount }).locator('button[type="submit"]').click()
  await expect(page.getByText(/操作已完成 · 回執|Operation completed · Receipt/)).toBeVisible()
  await open('approvals')
  await page.locator('[data-operation-id="finance.reward.grant"]').click()
  const reward = page.locator('form').filter({ has: page.locator('select[name="beneficiaryId"]') })
  await reward.locator('select').selectOption(owner)
  await reward.locator('[name="amount"]').fill('27')
  const marker = 'replay-' + randomUUID()
  await reward.locator('[name="reason"]').fill(marker)
  let dropped = false
  await page.route('**/*', async (route) => {
    if (!dropped && route.request().postData()?.includes(marker)) {
      dropped = true
      const response = await route.fetch()
      expect(response.ok()).toBe(true)
      await route.abort('failed')
    } else await route.continue()
  })
  const state = () =>
    unit.run(async (scope) => {
      const ledger = firestorePoints(scope, enterpriseId)
      return {
        balance: (await ledger.readAccount(owner))?.balance,
        count: (await ledger.listTransactions(owner)).length,
        consumed: (
          await firestoreBudget(scope).read({
            enterpriseId,
            affiliationVersion: 0,
            ownerGeneration: 0,
          })
        )?.consumed,
      }
    })
  await reward.locator('button[type="submit"]').click()
  const retry = page.getByRole('button', { name: /重送原操作|Retry original operation/ })
  await expect(retry).toBeVisible()
  const expected = { balance: 27, count: 1, consumed: 27 }
  expect(await state()).toEqual(expected)
  await retry.click()
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: /操作已完成|Operation completed/ })
      .first(),
  ).toBeVisible()
  expect(await state()).toEqual(expected)
})
