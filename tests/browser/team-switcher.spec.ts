import { loginThroughWorkspace, readAccountId } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { appOrigin } from '../../mocks/line/simulator/ports.ts'

for (const width of [390, 1280]) {
  test('企業與組織團隊切換、直接連結與撤權 ' + width, async ({ page }) => {
    // 兩種尺寸都會切換多個帳戶、重新登入並重載深層連結，再驗證撤權。
    test.slow()
    await page.setViewportSize({ width, height: 800 })
    const showSidebar = async () => {
      if (width < 768) await page.getByRole('button', { name: '切換側欄' }).click()
    }
    const enterpriseName = '企業總部 ' + width
    const api = page.request
    const headers = { origin: appOrigin }
    await loginThroughWorkspace(page, appOrigin)
    const userId = await readAccountId(api, appOrigin)
    const enterprise = 'enterprise:' + crypto.randomUUID()
    const org = 'organization:' + crypto.randomUUID()
    const eng = enterprise + '/' + crypto.randomUUID()
    const ops = org + '/' + crypto.randomUUID()
    async function post(path: string, data: object, expected = 200) {
      const response = await api.post('/api/' + path, { headers, data })
      expect(response.status()).toBe(expected)
      return response.json()
    }
    const foundingOrg = 'organization:' + crypto.randomUUID()
    await post(
      'account/manage-owners',
      { action: 'create', accountId: enterprise, name: enterpriseName },
      400,
    )
    await post('account/manage-owners', {
      action: 'create',
      accountId: foundingOrg,
      name: '創始組織',
    })
    await post('account/manage-owners', {
      action: 'create',
      accountId: enterprise,
      name: enterpriseName,
      organizationId: foundingOrg,
    })
    await post('account/manage-owners', { action: 'create', accountId: org, name: '北區組織' })
    await post('account/manage-teams', {
      action: 'create',
      accountId: enterprise,
      teamId: eng,
      name: '平台組',
      expectedVersion: 1,
    })
    await post('account/manage-teams', {
      action: 'create',
      accountId: org,
      teamId: ops,
      name: '營運組',
      expectedVersion: 1,
    })
    await post(
      'account/manage-teams',
      { action: 'link', accountId: org, teamId: eng, expectedVersion: 2 },
      400,
    )
    await post('account/manage-teams', {
      action: 'affiliate',
      accountId: org,
      enterpriseId: enterprise,
      expectedVersion: 2,
    })
    await post('account/manage-teams', {
      action: 'link',
      accountId: org,
      teamId: eng,
      expectedVersion: 3,
    })
    await post('account/list-my-accounts', { accountId: enterprise, teamId: ops }, 403)
    let reads = 0
    page.on('request', (req) => {
      if (new URL(req.url()).pathname === '/api/account/list-my-accounts') reads++
    })
    await page.goto('/?' + new URLSearchParams({ workspace: org }))
    await showSidebar()
    const toggle = page.getByRole('button', { name: /^切換帳戶，/ })
    await expect(toggle).toHaveAccessibleName('切換帳戶，北區組織')
    const initial = reads
    await toggle.click()
    await expect(page.getByRole('button', { name: '平台組 企業團隊' })).toBeVisible()
    await page.getByRole('button', { name: '營運組 組織團隊' }).click()
    await expect(toggle).toHaveAccessibleName('切換帳戶，北區組織 › 營運組')
    expect(new URL(page.url()).searchParams.get('team')).toBe(ops)
    expect(reads).toBe(initial)
    await page.reload()
    await showSidebar()
    await expect(toggle).toHaveAccessibleName('切換帳戶，北區組織 › 營運組')
    await post('iam/change-team-membership', {
      action: 'revoke',
      accountId: org,
      teamId: ops,
      expectedVersion: 4,
      userId,
    })
    await post('account/list-my-accounts', { accountId: org, teamId: ops }, 403)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(toggle).toHaveAccessibleName('切換帳戶，北區組織')
    await expect.poll(() => new URL(page.url()).searchParams.get('team')).toBeNull()
    expect(new URL(page.url()).searchParams.get('workspace')).toBe(org)
    await toggle.click()
    await page.getByRole('button', { name: '平台組 企業團隊' }).click()
    await expect(toggle).toHaveAccessibleName('切換帳戶，北區組織 › 平台組')
    await toggle.click()
    await page.getByRole('button', { name: enterpriseName + ' 企業帳戶' }).click()
    await expect(toggle).toHaveAccessibleName('切換帳戶，' + enterpriseName)
    expect(new URL(page.url()).searchParams.get('team')).toBeNull()

    let version = 5
    for (const name of ['北區', '南區']) {
      const parentTeamId = org + '/' + crypto.randomUUID()
      await post('account/manage-teams', {
        action: 'create',
        accountId: org,
        teamId: parentTeamId,
        name,
        expectedVersion: version++,
      })
      await post('account/manage-teams', {
        action: 'create',
        accountId: org,
        teamId: org + '/' + crypto.randomUUID(),
        name: '客服',
        parentTeamId,
        expectedVersion: version++,
      })
    }
    await page.goto('/?' + new URLSearchParams({ workspace: org, team: 'broken' }))
    await showSidebar()
    await expect(toggle).toHaveAccessibleName('切換帳戶，北區組織')
    await expect.poll(() => new URL(page.url()).searchParams.has('team')).toBe(false)
    await toggle.click()
    await expect(page.getByRole('button', { name: '南區 › 客服 組織團隊' })).toBeVisible()
    await page.getByRole('button', { name: '北區 › 客服 組織團隊' }).click()
    await expect(toggle).toHaveAccessibleName('切換帳戶，北區組織 › 北區 › 客服')

    const submitted: unknown[] = []
    page.on('request', (req) => {
      if (new URL(req.url()).pathname === '/api/account/list-my-accounts')
        submitted.push(req.postDataJSON()?.accountId)
    })
    await page.goto(
      '/?' + new URLSearchParams({ workspace: ' '.repeat(2), team: ops, from: 'line' }) + '#menu',
    )
    await showSidebar()
    await expect(toggle).toHaveAccessibleName('切換帳戶，Local developer')
    const recovered = new URL(page.url())
    expect(recovered.searchParams.has('workspace')).toBe(false)
    expect(recovered.searchParams.has('team')).toBe(false)
    expect(recovered.searchParams.get('from')).toBe('line')
    expect(recovered.hash).toBe('#menu')
    expect(submitted).not.toContain('  ')

    if (width < 768) {
      const drawer = page.getByRole('dialog', { name: 'Sidebar', exact: true })
      await expect(drawer).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(drawer).toBeHidden()
    }
    for (const [menu, name, path, id] of [
      ['Organizations', '北區組織', '/organizations/', org],
      ['Enterprises', enterpriseName, '/enterprises/', enterprise],
    ]) {
      await page.getByRole('button', { name: 'Account menu' }).click()
      await page.getByRole('menuitem', { name: menu, exact: true }).press('ArrowRight')
      await page
        .getByRole('menuitem', { name, exact: true })
        .and(page.locator('a[href^="' + path + encodeURIComponent(id) + '?"]'))
        .click()
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
      expect(decodeURIComponent(new URL(page.url()).pathname)).toBe(path + id)
      await page.getByRole('tab', { name: 'Teams', exact: true }).click()
      await expect(page).toHaveURL((url) => url.searchParams.get('section') === 'teams')
      await expect(page.getByRole('tabpanel', { name: 'Teams', exact: true })).toBeVisible()
      await page.getByRole('tab', { name: 'People', exact: true }).click()
      await expect(page.getByText(userId, { exact: true })).toBeVisible()
      if (id === org) {
        await page.getByRole('tab', { name: 'Teams', exact: true }).click()
        const teams = page.getByRole('region', { name: 'Team members' })
        await teams.getByLabel('管理團隊成員').selectOption(ops)
        await teams.getByLabel('使用者 ID').fill(userId)
        await teams.getByRole('button', { name: '新增成員' }).click()
        await expect(teams.getByText(userId, { exact: true })).toBeVisible()
        await teams.getByRole('button', { name: '移除成員' }).click()
        await expect(teams.getByText(userId, { exact: true })).toHaveCount(0)
      }
      await page.reload()
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
      await page.getByRole('tab', { name: 'Teams', exact: true }).click()
      await expect(page.getByRole('tabpanel', { name: 'Teams', exact: true })).toBeVisible()
      if (width === 1280) {
        const teamName = '詳情頁團隊 ' + crypto.randomUUID()
        await page.getByText(id === org ? '建立組織團隊' : '建立企業團隊', { exact: true }).click()
        await page.getByLabel('團隊名稱', { exact: true }).fill(teamName)
        await page.getByRole('button', { name: '建立團隊', exact: true }).click()
        await expect(
          page
            .getByRole('region', { name: 'Teams' })
            .getByRole('listitem')
            .filter({ hasText: teamName }),
        ).toBeVisible()
        if (id === enterprise) {
          const panel = page
            .getByRole('region', { name: 'Teams', exact: true })
            .locator('details')
            .filter({ has: page.locator('summary', { hasText: teamName }) })
          await panel.locator('summary').click()
          const founder = panel.getByRole('listitem').filter({ hasText: '創始組織' })
          await founder.getByRole('button', { name: '指派團隊', exact: true }).click()
          await founder.getByRole('button', { name: '解除指派', exact: true }).click()
          await expect(founder.getByRole('button', { name: '指派團隊', exact: true })).toBeEnabled()
        }
        if (id === org) {
          await page.getByRole('link', { name: teamName, exact: true }).click()
          await expect(page.getByRole('navigation', { name: 'Team', exact: true })).toBeVisible()
          await page.getByRole('link', { name: 'Child teams', exact: true }).click()
          await page.reload()
          await expect(page.getByText('尚無可見子團隊。')).toBeVisible()
          await page.getByRole('link', { name: 'Repositories', exact: true }).last().click()
          await page
            .getByRole('navigation', { name: 'Team', exact: true })
            .getByRole('link', { name: 'Settings' })
            .click()
          await expect(page.getByLabel('團隊名稱', { exact: true })).toBeVisible()
          await page.goto(
            path + encodeURIComponent(id) + '?' + new URLSearchParams({ workspace: id }),
          )
        }
        await page.getByText('Settings', { exact: true }).click()
        await page.getByLabel('名稱', { exact: true }).fill(name + ' 更新')
        await page.getByRole('button', { name: '儲存名稱' }).click()
        await expect(page.getByRole('heading', { name: name + ' 更新', exact: true })).toBeVisible()
      }
    }
  })
}

test('從帳戶選單先建立組織，再建立管理該組織的企業', async ({ page }) => {
  await loginThroughWorkspace(page, appOrigin)
  const toggle = page.getByRole('button', { name: /^切換帳戶，/ })
  await toggle.click()
  await expect(page.getByRole('button', { name: '建立企業', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: '建立組織', exact: true }).click()
  await page.getByLabel('組織名稱').fill('新創組織')
  await page.getByRole('button', { name: '確認建立組織' }).click()
  await expect(toggle).toHaveAccessibleName('切換帳戶，新創組織')
  await toggle.click()
  await page.getByRole('button', { name: '建立企業', exact: true }).click()
  await page.getByLabel('企業名稱').fill('多組織企業')
  await page.getByRole('button', { name: '確認建立企業' }).click()
  await expect(toggle).toHaveAccessibleName('切換帳戶，多組織企業')
  await toggle.click()
  await page.getByRole('button', { name: '新創組織 組織帳戶' }).click()
  await expect(toggle).toHaveAccessibleName('切換帳戶，新創組織')
  await toggle.click()
  await expect(page.getByRole('button', { name: '建立企業', exact: true })).toHaveCount(0)
})

test('組織統計、權限群組與父團隊變更可從正式網址重讀', async ({ page, browser, baseURL }) => {
  test.slow()
  await loginThroughWorkspace(page, appOrigin)
  const accountId = 'organization:' + crypto.randomUUID()
  const create = async (operation: string, data: object) => {
    const result = await page.request.post('/api/account/' + operation, {
      headers: { origin: appOrigin },
      data,
    })
    expect(result.ok()).toBe(true)
  }
  await create('manage-owners', { action: 'create', accountId, name: '組織統計案例' })
  const parent = accountId + '/' + crypto.randomUUID()
  const child = accountId + '/' + crypto.randomUUID()
  for (const [index, teamId] of [parent, child].entries())
    await create('manage-teams', {
      action: 'create',
      accountId,
      teamId,
      expectedVersion: index + 1,
      name: index ? '子組' : '父組',
    })
  const path = '/organizations/' + encodeURIComponent(accountId)
  await page.goto(path + '?' + new URLSearchParams({ workspace: accountId, section: 'insights' }))
  const insights = page.getByRole('region', { name: 'Organization Insights' })
  await expect(insights.locator('dd')).toHaveText(['0', '0'])
  for (const [endpoint, data] of [
    ['repository/', { ownerId: accountId, name: '統計用庫' }],
    [
      'project/create-project',
      { organizationId: accountId, title: '統計用專案', requestId: crypto.randomUUID() },
    ],
  ] as const) {
    expect(
      (await page.request.post('/api/' + endpoint, { headers: { origin: appOrigin }, data })).ok(),
    ).toBe(true)
  }
  await page.reload()
  await expect(insights.locator('dd')).toHaveText(['1', '1'])
  const other = await browser.newContext({ baseURL })
  try {
    const guest = await other.newPage()
    await loginThroughWorkspace(guest, appOrigin, 'Local owner')
    await guest.goto(page.url())
    await expect(guest.getByRole('region', { name: 'Organization Insights' })).toHaveCount(0)
    const denied = await guest.request.post('/api/project/list-my-projects', {
      headers: { origin: appOrigin },
      data: { organizationId: accountId },
    })
    expect(denied.status()).toBe(403)
  } finally {
    await other.close()
  }
  await page.getByRole('tab', { name: 'People', exact: true }).click()
  await page.getByRole('link', { name: 'Enterprise permissions' }).click()
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Enterprise owners' })).toBeVisible()
  await page.getByRole('link', { name: 'Organization permissions' }).click()
  await expect(page.getByRole('tab', { name: 'Pending collaborators' })).toBeVisible()
  const teamUrl = (teamId: string, page: string) =>
    path + '/teams/' + teamId.split('/')[1] + '/' + page
  const setParent = async (value: string) => {
    await page.getByLabel('Parent team').selectOption(value)
    const response = page.waitForResponse(
      (r) => r.url().endsWith('/api/account/manage-teams') && r.request().method() === 'POST',
    )
    await page.getByRole('button', { name: '儲存父團隊' }).click()
    expect((await response).ok()).toBe(true)
    await page.reload()
    await expect(page.getByLabel('Parent team')).toHaveValue(value)
  }
  await page.goto(teamUrl(child, 'settings'))
  await expect(page).toHaveURL((url) =>
    decodeURIComponent(url.pathname).endsWith('/teams/' + child.split('/')[1] + '/settings'),
  )
  await setParent(parent)
  await page.goto(teamUrl(parent, 'children'))
  await expect(page.getByRole('link', { name: '子組' })).toBeVisible()
  await page.goto(teamUrl(child, 'settings'))
  await setParent('')
  await page.goto(teamUrl(parent, 'children'))
  await expect(page.getByText('尚無可見子團隊。')).toBeVisible()
  const anotherOrg = 'organization:' + crypto.randomUUID()
  await create('manage-owners', { action: 'create', accountId: anotherOrg, name: '其他組織' })
  await page.goto(
    '/organizations/' + encodeURIComponent(anotherOrg) + '/teams/' + child.split('/')[1],
  )
  await expect(page.getByText('找不到可見團隊。')).toBeVisible()
})

test('企業概覽連到可見組織與企業團隊，團隊頁籤可重新載入', async ({ page }) => {
  await loginThroughWorkspace(page, appOrigin)
  const organizationId = 'organization:' + crypto.randomUUID()
  const enterpriseId = 'enterprise:' + crypto.randomUUID()
  for (const data of [
    { accountId: organizationId, name: '概覽測試組織' },
    { accountId: enterpriseId, name: '概覽測試企業', organizationId },
  ]) {
    const result = await page.request.post('/api/account/manage-owners', {
      headers: { origin: appOrigin },
      data: { action: 'create', ...data },
    })
    expect(result.ok()).toBe(true)
  }
  await page.goto(
    '/enterprises/' + enterpriseId + '?' + new URLSearchParams({ workspace: enterpriseId }),
  )
  await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('link', { name: '可見組織 · 1' }).click()
  await expect(page.getByRole('tabpanel', { name: 'Organizations' })).toContainText('概覽測試組織')
  await page.getByRole('tab', { name: 'Overview' }).click()
  await page.getByRole('link', { name: '可見企業團隊 · 0' }).click()
  await page.reload()
  await expect(page.getByRole('tabpanel', { name: 'Teams', exact: true })).toContainText(
    '尚無可見團隊',
  )
})
