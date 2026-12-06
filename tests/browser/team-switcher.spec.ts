import { loginThroughWorkspace, readAccountId } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { appOrigin } from '../../mocks/line/simulator/ports.ts'

for (const width of [390, 1280]) {
  test('企業與組織團隊切換、直接連結與撤權 ' + width, async ({ page }) => {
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
    await post('account/manage-owners', { action: 'create', accountId: enterprise, name: enterpriseName }, 400)
    await post('account/manage-owners', { action: 'create', accountId: foundingOrg, name: '創始組織' })
    await post('account/manage-owners', { action: 'create', accountId: enterprise, name: enterpriseName, organizationId: foundingOrg })
    await post('account/manage-owners', { action: 'create', accountId: org, name: '北區組織' })
    await post('account/manage-teams', { action: 'create', accountId: enterprise, teamId: eng, name: '平台組', expectedVersion: 1 })
    await post('account/manage-teams', { action: 'create', accountId: org, teamId: ops, name: '營運組', expectedVersion: 1 })
    await post('account/manage-teams', { action: 'link', accountId: org, teamId: eng, expectedVersion: 2 }, 400)
    await post('account/manage-teams', { action: 'affiliate', accountId: org, enterpriseId: enterprise, expectedVersion: 2 })
    await post('account/manage-teams', { action: 'link', accountId: org, teamId: eng, expectedVersion: 3 })
    await post('account/list-my-accounts', { accountId: enterprise, teamId: ops }, 403)
    let reads = 0
    page.on('request', req => { if (new URL(req.url()).pathname === '/api/account/list-my-accounts') reads++ })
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
    await post('iam/change-team-membership', { action: 'revoke', accountId: org, teamId: ops, expectedVersion: 4, userId })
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
      await post('account/manage-teams', { action: 'create', accountId: org, teamId: parentTeamId, name, expectedVersion: version++ })
      await post('account/manage-teams', { action: 'create', accountId: org, teamId: org + '/' + crypto.randomUUID(),
        name: '客服', parentTeamId, expectedVersion: version++ })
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
    page.on('request', req => {
      if (new URL(req.url()).pathname === '/api/account/list-my-accounts') submitted.push(req.postDataJSON()?.accountId)
    })
    await page.goto('/?' + new URLSearchParams({ workspace: ' '.repeat(2), team: ops, from: 'line' }) + '#menu')
    await showSidebar()
    await expect(toggle).toHaveAccessibleName('切換帳戶，Local developer')
    const recovered = new URL(page.url())
    expect(recovered.searchParams.has('workspace')).toBe(false)
    expect(recovered.searchParams.has('team')).toBe(false)
    expect(recovered.searchParams.get('from')).toBe('line')
    expect(recovered.hash).toBe('#menu')
    expect(submitted).not.toContain('  ')

    for (const [menu, name, path, id] of [
      ['Your organizations', '北區組織', '/organizations/', org],
      ['Your enterprises', enterpriseName, '/enterprises/', enterprise],
    ]) {
      if (width < 768 && !(await page.getByRole('button', { name: 'Account menu' }).isVisible()))
        await showSidebar()
      await page.getByRole('button', { name: 'Account menu' }).click()
      await page.getByRole('menuitem', { name: menu }).press('ArrowRight')
      await page.getByRole('menuitem', { name, exact: true })
        .and(page.locator('a[href^="' + path + encodeURIComponent(id) + '?"]')).click()
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
      expect(decodeURIComponent(new URL(page.url()).pathname)).toBe(path + id)
      await page.getByText('Members', { exact: true }).click()
      await expect(page.getByText(userId, { exact: true })).toBeVisible()
      if (id === org) {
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
      if (width === 1280) {
        const teamName = '詳情頁團隊 ' + crypto.randomUUID()
        await page.getByText(id === org ? '建立組織團隊' : '建立企業團隊', { exact: true }).click()
        await page.getByLabel('團隊名稱', { exact: true }).fill(teamName)
        await page.getByRole('button', { name: '建立團隊', exact: true }).click()
        await expect(page.getByRole('region', { name: 'Teams' }).getByText(teamName)).toBeVisible()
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
