import { expect } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

test('Finance 預算、獎勵與沖銷共同交易，並按需載入具名操作', async ({
  page,
  actorScope,
  baseURL,
}) => {
  test.setTimeout(180_000)
  const actor = actorScope[0]!
  const origin = new URL(baseURL!).origin
  const requests = new Set<string>()
  page.on('request', (request) => {
    if (request.resourceType() === 'script') requests.add(new URL(request.url()).pathname)
  })
  const loaded = (file: string) => [...requests].some((path) => path.endsWith('/' + file))
  await openScopedPage(page, baseURL!, actor)
  await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
  expect(loaded('budget-operations.tsx')).toBe(false)
  expect(loaded('disbursement-operations.tsx')).toBe(false)
  const organization = 'organization:' + crypto.randomUUID()
  const enterprise = 'enterprise:' + crypto.randomUUID()
  for (const data of [
    { action: 'create', accountId: organization, name: 'Finance 測試組織' },
    {
      action: 'create',
      accountId: enterprise,
      organizationId: organization,
      name: 'Finance 測試企業',
    },
  ]) {
    expect(
      (
        await page.request.post('/api/account/manage-owners', { headers: { origin }, data })
      ).status(),
    ).toBe(200)
  }
  const visit = (path: string) =>
    page.goto(path + '?' + new URLSearchParams({ workspace: enterprise }))
  await visit('/points')
  await expect(page.getByText('此企業尚未啟用積分計畫。')).toBeVisible()
  await page.getByLabel('計畫名稱').fill('財務獎勵')
  await page.getByRole('button', { name: '建立積分計畫', exact: true }).click()
  await expect(page.getByText('財務獎勵 · 可用積分')).toBeVisible()
  async function scope() {
    const region = page.getByRole('region', { name: 'Points 財務範圍' })
    await region.getByLabel('企業 ID', { exact: true }).fill(enterprise)
    await region.getByLabel('組織 ID（企業根預算留空）').fill('')
    await region.getByRole('button', { name: '使用此財務範圍' }).click()
    return region
  }
  await visit('/tools/finance-budget')
  expect(loaded('budget-operations.tsx')).toBe(false)
  const budgets = await scope()
  await budgets
    .getByRole('group', { name: '預算具名操作' })
    .getByRole('button', { name: '建立企業預算' })
    .click()
  const create = budgets.getByRole('region', { name: '建立企業預算', exact: true })
  await create.getByLabel('Points 數量').fill('500')
  await create.getByRole('button', { name: '建立企業預算' }).click()
  await expect(create.getByText(/操作已完成/)).toBeVisible()
  await expect(create.getByText('500 P', { exact: true })).toHaveCount(2)
  expect(loaded('budget-operations.tsx')).toBe(true)
  expect(loaded('disbursement-operations.tsx')).toBe(false)

  await visit('/tools/finance-approvals')
  const finance = await scope()
  await finance
    .getByRole('group', { name: '財務具名操作' })
    .getByRole('button', { name: '發放預算獎勵' })
    .click()
  const grant = finance.getByRole('region', { name: '發放預算獎勵', exact: true })
  await grant.getByLabel('受益用戶').selectOption(actor.accountId)
  await grant.getByLabel('Points 數量').fill('100')
  await grant.getByLabel('用途／原因').fill('瀏覽器財務獎勵')
  await grant.getByRole('button', { name: '發放預算獎勵' }).click()
  await expect(grant.getByText('操作已完成')).toBeVisible()
  await expect(grant.getByText('瀏覽器財務獎勵 · 100 P · 已執行')).toBeVisible()
  const intent = (await grant.getByText(/^本次意圖 /).innerText()).replace('本次意圖 ', '')
  await visit('/points')
  await expect(page.getByText(/企業已啟用財務預算/)).toBeVisible()
  await expect(page.getByText('100', { exact: true })).toBeVisible()
  await visit('/tools/finance-reconciliation')
  const reconcile = await scope()
  const actions = reconcile.getByRole('group', { name: '財務具名操作' })
  await actions.getByRole('button', { name: '核對來源交易' }).click()
  const verify = reconcile.getByRole('region', { name: '核對來源交易', exact: true })
  await verify.getByLabel('財務紀錄').selectOption(intent)
  await verify.getByRole('button', { name: '核對來源交易' }).click()
  await expect(verify.getByText('原始交易與財務紀錄一致')).toBeVisible()
  await actions.getByRole('button', { name: '沖銷並返還預算' }).click()
  const reverse = reconcile.getByRole('region', { name: '沖銷並返還預算', exact: true })
  await reverse.getByLabel('財務紀錄').selectOption(intent)
  await reverse.getByLabel('用途／原因').fill('瀏覽器財務沖銷')
  await reverse.getByRole('button', { name: '沖銷並返還預算' }).click()
  await expect(reverse.getByText('操作已完成')).toBeVisible()
  await expect(
    reverse.getByRole('status').getByText('瀏覽器財務獎勵 · 100 P · 已沖銷'),
  ).toBeVisible()
  await visit('/tools/finance-budget')
  const reread = await scope()
  await reread
    .getByRole('group', { name: '預算具名操作' })
    .getByRole('button', { name: '查閱預算' })
    .click()
  await expect(
    reread
      .getByRole('region', { name: '查閱預算', exact: true })
      .getByText('500 P', { exact: true }),
  ).toHaveCount(2)
  await visit('/points')
  await expect(page.getByText('0', { exact: true })).toBeVisible()
  await visit('/tools/finance-applications')
  const history = page.getByRole('region', { name: '本人財務歷史', exact: true })
  await history.getByRole('button', { name: '本人財務歷史', exact: true }).click()
  await expect(history.getByText('瀏覽器財務獎勵 · 100 P · 已沖銷')).toBeVisible()
  await history.getByRole('button', { name: '核對本人交易' }).click()
  await expect(history.getByText('原始交易與財務紀錄一致')).toBeVisible()
  await visit('/tools/finance-budget')
  const allocationScope = page.getByRole('region', { name: 'Points 財務範圍' })
  await allocationScope.getByLabel('工作帳戶').selectOption(organization)
  await allocationScope.getByRole('button', { name: '使用此財務範圍' }).click()
  await allocationScope
    .getByRole('group', { name: '預算具名操作' })
    .getByRole('button', { name: '撥配額度' })
    .click()
  const allocate = allocationScope.getByRole('region', { name: '撥配額度', exact: true })
  await allocate.getByLabel('Points 數量').fill('50')
  await allocate.getByRole('button', { name: '撥配額度' }).click()
  await expect(allocate.getByText(/操作已完成/)).toBeVisible()
  await allocationScope
    .getByRole('group', { name: '預算具名操作' })
    .getByRole('button', { name: '收回額度' })
    .click()
  const reclaim = allocationScope.getByRole('region', { name: '收回額度', exact: true })
  await reclaim.getByLabel('Points 數量').fill('50')
  await reclaim.getByRole('button', { name: '收回額度' }).click()
  await expect(reclaim.getByText(/操作已完成/)).toBeVisible()
  await visit('/tools/finance-budget')
  const operationScope = await scope()
  const read = operationScope
    .getByRole('group', { name: '預算具名操作' })
    .getByRole('button', { name: '查閱預算' })
  await expect(read).toHaveAttribute('data-operation-id', 'finance.budget.read')
  await read.click()
  await expect(
    operationScope
      .getByRole('region', { name: '查閱預算', exact: true })
      .getByText('500 P', { exact: true }),
  ).toHaveCount(2)
  await visit('/tools/finance-approvals')
  const reviews = page.getByRole('region', { name: 'Points 財務範圍' })
  await reviews.getByLabel('企業 ID', { exact: true }).fill(enterprise)
  await reviews.getByLabel('組織 ID（企業根預算留空）').fill(organization)
  await reviews.getByRole('button', { name: '使用此財務範圍' }).click()
  const approve = reviews.locator('[data-operation-id="finance.request.approve"]')
  await expect(approve).toHaveAttribute('aria-pressed', 'true')
  await reviews.locator('[data-operation-id="finance.request.list"]').click()
  await expect(approve).toHaveAttribute('aria-pressed', 'false')
  await expect(reviews.getByRole('combobox', { name: '財務紀錄', exact: true })).toHaveCount(0)
  await approve.click()
  await expect(reviews.getByRole('combobox', { name: '財務紀錄' })).toBeVisible()
  await reviews.getByLabel('組織 ID（企業根預算留空）').fill('')
  await expect(approve).toHaveCount(0)
})
