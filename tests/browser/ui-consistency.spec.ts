import { expect } from '@playwright/test'
import type { Locator } from '@playwright/test'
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

/** Compare registry controls without requiring identical widths in different form layouts. */
async function controlStyle(control: Locator) {
  await expect(control).toBeVisible()
  return control.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      height: style.height,
      radius: style.borderTopLeftRadius,
      border: style.borderTopWidth,
      borderColor: style.borderTopColor,
      padding: style.paddingLeft,
      background: style.backgroundColor,
    }
  })
}

test('Fork 與 Finance、Points、Dashboard、Profile、Repository Location 共用版型，手機無額外水平溢位', async ({
  page,
  baseURL,
  actorScope,
}) => {
  test.setTimeout(90_000)
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]
  await page.setViewportSize({ width: 1280, height: 900 })
  await openScopedPage(page, origin, actor)
  const created = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'ui-style-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const first = await page.request.post(
    '/api/repositories/' +
      encodeURIComponent(actor.accountId) +
      '/' +
      repository.id +
      '/version-control',
    {
      headers: { origin },
      data: {
        action: 'push',
        subject: actor.accountId,
        requestId: crypto.randomUUID(),
        branch: 'main',
        expectedHeadCommitId: null,
        resourceId: 'fixture',
        content: 'layout',
        message: 'First commit',
      },
    },
  )
  expect(first.ok()).toBe(true)
  const fork =
    '/repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id + '/fork'
  await page.goto(fork)
  await expect(page.getByRole('button', { name: 'Initialize version control' })).toHaveCount(0)
  const source = page.getByRole('article', { name: '衍生儲存庫清單' })
  const expected = await panelStyle(source)
  expect(expected.border).toBe('1px')
  expect(expected.padding).toBe('12px')
  await expect(page.getByRole('combobox', { name: 'Branch' })).toHaveAttribute(
    'data-slot',
    'native-select',
  )

  const repositoryPath = fork.slice(0, -'/fork'.length)
  await page.goto(repositoryPath + '/pulls')
  await page.getByText('新增合併請求', { exact: true }).click()
  const draft = page.getByRole('checkbox', { name: '建立草稿' })
  await expect(draft).toHaveAttribute('data-slot', 'checkbox')
  await draft.focus()
  await expect(draft).toBeFocused()
  await draft.press('Space')
  await expect(draft).toBeChecked()
  await draft.press('Space')
  await expect(draft).not.toBeChecked()

  await page.goto(repositoryPath + '/pulse')
  const pulsePeriod = page.getByRole('link', { name: '近 30 天' })
  const periodStyle = await controlStyle(pulsePeriod)
  await pulsePeriod.click()
  await expect(page).toHaveURL(/pulse.*days=30/)
  await page.reload()
  await expect(pulsePeriod).toHaveAttribute('aria-current', 'page')
  await page.goto(repositoryPath + '/insights/commits')
  const insightPeriod = page.getByRole('link', { name: '4 週', exact: true })
  expect(await controlStyle(insightPeriod)).toEqual(periodStyle)
  await insightPeriod.click()
  await expect(page).toHaveURL(/weeks=4/)
  await page.reload()
  await expect(insightPeriod).toHaveAttribute('aria-current', 'page')

  await page.goto(repositoryPath + '/content/files')
  const filesEmpty = page.getByText('尚無檔案。', { exact: true })
  await expect(filesEmpty).toHaveClass(/resource-list-empty/)
  await expect(filesEmpty).toHaveAttribute('role', 'status')
  const emptyStyle = await panelStyle(filesEmpty)
  await page.goto(repositoryPath + '/wiki')
  const wikiEmpty = page.getByText('尚無 Wiki 頁面。', { exact: true })
  await expect(wikiEmpty).toHaveAttribute('role', 'status')
  expect(await panelStyle(wikiEmpty)).toEqual(emptyStyle)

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
  // Capture the resting border before focus starts the native select's color transition.
  const selectStyle = await controlStyle(currency)
  await currency.focus()
  await expect(currency).toBeFocused()
  await currency.selectOption('JPY')
  await expect(currency).toHaveValue('JPY')
  await currency.blur()
  await expect.poll(() => controlStyle(currency)).toEqual(selectStyle)
  const inputStyle = await controlStyle(application.getByLabel('費用說明'))
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await panelStyle(application)).toEqual(expected)
  await expect
    .poll(async () =>
      page.locator('.mini-app-content').evaluate((el) => el.scrollWidth - el.clientWidth),
    )
    .toBeLessThanOrEqual(1)

  // Compare the same heading and theme tokens at each viewport, without imposing a new theme switcher.
  const heading = page.locator('.mini-app-content h1').first()
  const mobileHeadingSize = await heading.evaluate((element) => getComputedStyle(element).fontSize)
  await page.evaluate(() => document.documentElement.classList.add('dark'))
  const darkPanel = await panelStyle(application)
  expect(darkPanel.background).not.toBe(expected.background)
  expect(darkPanel.padding).toBe(expected.padding)
  await page.evaluate(() => document.documentElement.classList.remove('dark'))
  expect(await panelStyle(application)).toEqual(expected)

  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: '儀表板', exact: true })).toHaveCSS(
    'font-size',
    mobileHeadingSize,
  )
  const dashboard = page.getByRole('region', { name: '指派給我的未關閉 Issue', exact: true })
  expect(await panelStyle(dashboard)).toEqual({ ...expected, padding: '16px' })
  const organization = 'organization:' + crypto.randomUUID()
  const org = await page.request.post('/api/account/manage-owners', {
    headers: { origin },
    data: { action: 'create', accountId: organization, name: 'UI 版型測試組織' },
  })
  expect(org.ok()).toBe(true)
  await page.goto('/points?' + new URLSearchParams({ organization }))
  const points = page.locator('.ui-panel').filter({ hasText: '此組織沒有歷史積分計畫。' })
  expect(await panelStyle(points)).toEqual(expected)
  await expect(page.getByText('歷史組織帳本（唯讀），未轉換為企業積分。')).toBeVisible()
  await expect(page.getByRole('combobox', { name: '積分帳戶' })).toHaveAttribute(
    'data-slot',
    'native-select',
  )

  // Profile and tool forms inherit the same registry treatment rather than local borders.
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/profile')
  const profile = page.getByRole('region', { name: '個人資料' })
  await profile.getByRole('button', { name: '編輯個人資料' }).click()
  expect(await controlStyle(profile.getByLabel('顯示名稱'))).toEqual(inputStyle)
  await profile.getByRole('button', { name: '取消', exact: true }).click()

  const updated = await page.request.post('/api/repository/manage', {
    headers: { origin },
    data: { action: 'set-address', id: repository.id, address: '臺北市', addressCenter: '25,121' },
  })
  expect(updated.ok()).toBe(true)
  await page.goto(repositoryPath + '/location')
  const target = page.getByRole('combobox', { name: 'B · 目的地儲存庫' })
  expect(await controlStyle(target)).toEqual(selectStyle)
  expect(await panelStyle(target.locator('xpath=ancestor::section[1]'))).toEqual(expected)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(target).toBeVisible()
  await expect
    .poll(() => page.locator('.mini-app-content').evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBeLessThanOrEqual(1)
})
