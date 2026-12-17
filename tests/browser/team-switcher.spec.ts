import {
  loginThroughWorkspace,
  loginWithLine,
  openScopedPage,
  readAccountId,
  scopedTest,
} from '../support/browser-firebase.ts'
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
    const enterpriseName = '企業總部 ' + width + '-' + crypto.randomUUID().slice(0, 8)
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
    await post('account/list-my-accounts', { accountId: enterprise, teamId: ops }, 403)
    // 登入只等到 session 成立。先卸載個人首頁，避免其延遲載入的側欄請求混入組織頁。
    await page.goto('about:blank')
    let reads = 0
    const scripts = new Set<string>()
    page.on('request', (req) => {
      if (req.resourceType() === 'script') scripts.add(new URL(req.url()).pathname)
      if (new URL(req.url()).pathname === '/api/account/list-my-accounts') reads++
    })
    await page.goto('/?' + new URLSearchParams({ workspace: org }))
    await showSidebar()
    const toggle = page.getByRole('button', { name: /^切換帳戶，/ })
    await expect(toggle).toHaveAccessibleName('切換帳戶，北區組織')
    await expect(page.getByRole('button', { name: '建立程式庫', exact: true })).toBeVisible()
    const requested = (file: string) => [...scripts].some((path) => path.endsWith('/' + file))
    expect(requested('sidebar-repositories.tsx')).toBe(true)
    expect(requested('repository-directory.tsx')).toBe(true)
    expect(requested('use-observed-collection.browser.ts')).toBe(false)
    expect(requested('collection.browser.ts')).toBe(false)
    // 先觀察權限通知帶來的目錄更新，避免將啟動時的重查計入同帳戶切換。
    await toggle.click()
    const linkedTeam = page.getByRole('button', { name: '平台組 企業團隊' })
    await expect(page.getByRole('button', { name: '營運組 組織團隊' })).toBeVisible()
    await expect(linkedTeam).toHaveCount(0)
    await post('account/manage-teams', {
      action: 'link',
      accountId: org,
      teamId: eng,
      expectedVersion: 3,
    })
    await expect(linkedTeam).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(linkedTeam).toBeHidden()
    const initial = reads
    await toggle.click()
    await expect(linkedTeam).toBeVisible()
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

    const submitted: Array<unknown> = []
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
      const drawer = page.getByRole('dialog', { name: '側欄', exact: true })
      await expect(drawer).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(drawer).toBeHidden()
    }
    for (const [menu, name, path, id] of [
      ['組織', '北區組織', '/organizations/', org],
      ['企業', enterpriseName, '/enterprises/', enterprise],
    ]) {
      await page.getByRole('button', { name: '帳戶選單' }).click()
      const submenu = page.getByRole('menuitem', { name: menu, exact: true })
      await expect(submenu).toBeVisible()
      await submenu.press('ArrowRight')
      await page
        .getByRole('menuitem', { name, exact: true })
        .and(page.locator('a[href^="' + path + encodeURIComponent(id) + '?"]'))
        .click()
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
      expect(decodeURIComponent(new URL(page.url()).pathname)).toBe(path + id)
      await page.getByRole('tab', { name: '團隊', exact: true }).click()
      await expect(page).toHaveURL((url) => url.searchParams.get('section') === 'teams')
      await expect(page.getByRole('tabpanel', { name: '團隊', exact: true })).toBeVisible()
      await page.getByRole('tab', { name: '人員', exact: true }).click()
      await expect(page.locator('[data-person="' + userId + '"]')).toBeVisible()
      if (id === org) {
        await page.getByRole('tab', { name: '團隊', exact: true }).click()
        const teams = page.getByRole('region', { name: 'Team members' })
        await teams.getByLabel('管理團隊成員').selectOption(ops)
        await teams.getByLabel('搜尋成員').fill('Local developer')
        await teams
          .locator('[data-account="' + userId + '"]')
          .getByRole('button', { name: /^Local developer · / })
          .click()
        await teams.getByRole('button', { name: '新增成員' }).click()
        await expect(teams.locator('[data-person="' + userId + '"]')).toBeVisible()
        await teams.getByRole('button', { name: '移除成員' }).click()
        await expect(teams.locator('[data-person="' + userId + '"]')).toHaveCount(0)
      }
      await page.reload()
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
      await page.getByRole('tab', { name: '團隊', exact: true }).click()
      await expect(page.getByRole('tabpanel', { name: '團隊', exact: true })).toBeVisible()
      if (width === 1280) {
        const teamName = '詳情頁團隊 ' + crypto.randomUUID()
        await page.getByText(id === org ? '建立組織團隊' : '建立企業團隊', { exact: true }).click()
        await page.getByLabel('團隊名稱', { exact: true }).fill(teamName)
        await page.getByRole('button', { name: '建立團隊', exact: true }).click()
        await expect(
          page
            .getByRole('region', { name: '團隊' })
            .getByRole('listitem')
            .filter({ hasText: teamName }),
        ).toBeVisible()
        if (id === enterprise) {
          const panel = page
            .getByRole('region', { name: '團隊', exact: true })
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
          await expect(page.getByRole('navigation', { name: '團隊', exact: true })).toBeVisible()
          await page.getByRole('link', { name: '子團隊', exact: true }).click()
          await page.reload()
          await expect(page.getByText('尚無可見子團隊。')).toBeVisible()
          await page.getByRole('link', { name: '儲存庫', exact: true }).last().click()
          await page
            .getByRole('navigation', { name: '團隊', exact: true })
            .getByRole('link', { name: '設定' })
            .click()
          await expect(page.getByLabel('團隊名稱', { exact: true })).toBeVisible()
          await page.goto(
            path + encodeURIComponent(id) + '?' + new URLSearchParams({ workspace: id }),
          )
        }
        await page.getByRole('tab', { name: '設定', exact: true }).click()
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
  for (const [title, item] of [
    ['儲存庫', '統計用庫'],
    ['專案', '統計用專案'],
  ]) {
    await page.getByRole('tab', { name: title, exact: true }).click()
    await page.reload()
    await expect(
      page.getByRole('tabpanel', { name: title, exact: true }).getByRole('link', { name: item }),
    ).toBeVisible()
  }
  await page.getByRole('tab', { name: '洞察', exact: true }).click()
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
  await page.getByRole('tab', { name: '人員', exact: true }).click()
  await page.getByRole('tab', { name: '組織擁有者' }).click()
  await page.reload()
  await expect(page.getByRole('tab', { name: '組織擁有者' })).toBeVisible()
  await page.getByRole('tab', { name: '成員', exact: true }).click()
  await expect(page.getByRole('tab', { name: '待接受的儲存庫邀請' })).toBeVisible()
  const teamUrl = (teamId: string, pageIndex: string) =>
    path + '/teams/' + teamId.split('/')[1] + '/' + pageIndex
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
  await expect(page.getByRole('tab', { name: '總覽' })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('link', { name: '可見組織 · 1' }).click()
  await expect(page.getByRole('tabpanel', { name: '組織' })).toContainText('概覽測試組織')
  await page.getByRole('tab', { name: '總覽' }).click()
  await page.getByRole('link', { name: '可見企業團隊 · 0' }).click()
  await page.reload()
  await expect(page.getByRole('tabpanel', { name: '團隊', exact: true })).toContainText(
    '尚無可見團隊',
  )
})

scopedTest(
  '企業團隊成員能開啟組織並在解除連結後離開',
  { tag: '@isolated' },
  async ({ page, request, actorScope }) => {
    const { adminFirestore } =
      await import('../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts')
    const owner = await loginWithLine(request, appOrigin, actorScope[1].token)
    const staff = actorScope[0]
    const enterpriseId = 'enterprise:' + crypto.randomUUID()
    const accountId = 'organization:' + crypto.randomUUID()
    const teamId = enterpriseId + '/' + crypto.randomUUID()
    const accounts = adminFirestore().collection('accounts')
    await accounts.doc(enterpriseId).set({
      version: 1,
      name: '總部',
      members: [owner, staff.accountId],
      directOwners: [owner],
      teams: [
        { id: teamId, ownerAccountId: enterpriseId, name: '財務部', members: [staff.accountId] },
      ],
    })
    await accounts
      .doc(accountId)
      .set({ version: 1, name: '分公司', enterpriseId, members: [owner], directOwners: [owner] })
    const link = async (action: 'link' | 'unlink', expectedVersion: number) => {
      const result = await request.post('/api/account/manage-teams', {
        headers: { origin: appOrigin },
        data: { action, accountId, teamId, expectedVersion },
      })
      expect(result.status()).toBe(200)
    }
    await link('link', 1)
    await openScopedPage(
      page,
      appOrigin + '/?' + new URLSearchParams({ workspace: accountId }),
      staff,
    )
    const toggle = page.getByRole('button', { name: '切換帳戶，分公司', exact: true })
    await expect(toggle).toBeVisible()
    await page.reload()
    await expect(toggle).toBeVisible()
    await toggle.click()
    await expect(page.getByRole('button', { name: '財務部 企業團隊' })).toBeVisible()
    await link('unlink', 2)
    await expect.poll(() => new URL(page.url()).searchParams.get('workspace')).not.toBe(accountId)
    await expect(toggle).toBeHidden()
  },
)
