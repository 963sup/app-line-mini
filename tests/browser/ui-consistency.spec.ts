import { expect, type Locator } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

/** Verify shared visual contracts through the actual routes, not isolated CSS fixtures. */
async function panelStyle(panel: Locator) {
  await expect(panel).toBeVisible()
  return panel.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      radius: style.borderTopLeftRadius,
      border: style.borderTopWidth,
      borderColor: style.borderTopColor,
      padding: style.paddingTop,
      background: style.backgroundColor,
    }
  })
}

test('Fork 與 Finance、Points、Dashboard 共用版型，手機無額外水平溢位', async ({
  page,
  baseURL,
  actorScope,
}) => {
  test.setTimeout(90_000)
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]!
  await page.setViewportSize({ width: 1280, height: 900 })
  await openScopedPage(page, origin, actor)
  const created = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'ui-style-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const fork =
    '/repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id + '/fork'
  await page.goto(fork)
  await page.getByRole('button', { name: 'Initialize version control' }).click()
  const source = page.getByRole('article', { name: 'Forks' })
  const expected = await panelStyle(source)
  expect(expected.border).toBe('1px')
  expect(expected.padding).toBe('12px')
  await expect(page.getByRole('combobox', { name: 'Branch' })).toHaveAttribute(
    'data-slot',
    'native-select',
  )

  await page.goto('/tools/finance-applications')
  const application = page.getByRole('region', { name: '個人申請', exact: true })
  expect(await panelStyle(application)).toEqual(expected)
  await expect(page.getByRole('region', { name: '申請', exact: true })).toHaveCSS(
    'border-top-width',
    '0px',
  )
  await application.getByRole('button', { name: '新增申請草稿' }).click()
  const currency = application.getByRole('combobox', { name: '幣別' })
  await expect(currency).toHaveAttribute('data-slot', 'native-select')
  await currency.focus()
  await expect(currency).toBeFocused()
  await currency.selectOption('JPY')
  await expect(currency).toHaveValue('JPY')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await panelStyle(application)).toEqual(expected)
  await expect
    .poll(async () =>
      page.locator('.mini-app-content').evaluate((el) => el.scrollWidth - el.clientWidth),
    )
    .toBeLessThanOrEqual(1)

  await page.goto('/dashboard')
  const dashboard = page.getByRole('region', { name: '指派給我' })
  expect(await panelStyle(dashboard)).toEqual({ ...expected, padding: '16px' })
  const organization = 'organization:' + crypto.randomUUID()
  const org = await page.request.post('/api/account/manage-owners', {
    headers: { origin },
    data: { action: 'create', accountId: organization, name: 'UI 版型測試組織' },
  })
  expect(org.ok()).toBe(true)
  await page.goto('/points?' + new URLSearchParams({ organization }))
  const points = page.locator('.ui-panel').filter({ hasText: '此組織尚未啟用積分計畫。' })
  expect(await panelStyle(points)).toEqual(expected)
  await expect(page.getByRole('combobox', { name: '發行組織' })).toHaveAttribute(
    'data-slot',
    'native-select',
  )
})
