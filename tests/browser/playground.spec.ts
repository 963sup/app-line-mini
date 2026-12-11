import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { loginThroughWorkspace } from '../support/browser-firebase.ts'

test('Demo 從正式入口重讀企業、組織與同組織資源', async ({ page, baseURL }) => {
  test.setTimeout(150_000)
  page.setDefaultTimeout(20_000)
  function seed() {
    return execFileSync(process.execPath, ['mocks/firebase/seed-playground.ts'], {
      encoding: 'utf8',
      timeout: 45_000,
    }).trim()
  }
  const demoPath = seed()
  expect(seed()).toBe(demoPath)
  await loginThroughWorkspace(page, baseURL!)

  await page.goto(demoPath)
  const demo = page.getByRole('region', { name: 'Demo 資源' })
  await expect(demo.getByRole('listitem')).toHaveCount(8)
  await demo.getByRole('link', { name: '企業及所屬組織' }).click()
  await expect(page.getByRole('heading', { name: 'Demo Enterprise', exact: true })).toBeVisible()
  await page.goBack()
  await demo.getByRole('link', { name: '探索組織團隊與企業團隊連結' }).click()
  await expect(page.getByText('Demo Organization Team', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Demo Enterprise Team', { exact: true }).first()).toBeVisible()
  await page.goBack()
  await demo.getByRole('link', { name: '開啟儲存庫' }).click()
  await expect(page).toHaveURL(/\/repositories\/[^/]+\/[^/?]+/)
  await expect(page.getByText('demo-repository', { exact: true }).first()).toBeVisible()
  await page.goBack()
  await demo.getByRole('link', { name: '開啟專案' }).click()
  await expect(page).toHaveURL(/\/projects\/[^/]+\/\d+/)
  await expect(page.getByText('Demo Project', { exact: true }).first()).toBeVisible()
  await page.goto(demoPath)
  await demo.getByRole('link', { name: '檢視 LINE 群組綁定' }).click()
  await expect(page.getByText('C' + '2'.repeat(32), { exact: true })).toBeVisible()
  await page.goBack()

  const playground = page.getByRole('navigation', { name: 'Playground' })
  await playground.getByRole('link', { name: '業務情境' }).click()
  await page.getByRole('link', { name: '開啟 Demo Repository' }).click()
  const issueTitle = 'Playground Issue ' + crypto.randomUUID()
  await page.getByText('New issue', { exact: true }).click()
  await page.getByLabel('Issue 標題').fill(issueTitle)
  await page.getByRole('button', { name: '建立 Issue', exact: true }).click()
  await page.getByRole('button', { name: new RegExp(issueTitle) }).click()
  await page.getByRole('button', { name: '加入 Project', exact: true }).click()
  await page
    .getByRole('combobox', { name: 'Project', exact: true })
    .selectOption({ label: 'Demo Project' })
  await page.getByRole('button', { name: '確認收錄' }).click()
  await expect(page.getByRole('list', { name: 'Demo Project 的項目' })).toContainText(issueTitle)
  await page.goto(demoPath)
  await playground.getByRole('link', { name: '業務工具' }).click()
  await playground.getByRole('link', { name: '操作與事件' }).click()
  await expect(page.getByRole('heading', { name: 'Issue 收錄驗證' })).toBeVisible()
  await page.getByRole('link', { name: '查閱專案收錄結果' }).click()
  await expect(page.getByText(issueTitle, { exact: true }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Account menu' })).toHaveCount(0)
  await page.getByRole('button', { name: '重新登入', exact: true }).click()
  await loginThroughWorkspace(page, baseURL!, 'Local owner')
  const activityUrl = new URL(demoPath, baseURL)
  activityUrl.searchParams.set('playground', 'activity')
  await page.goto(activityUrl.href)
  await expect(page.getByText(/目前登入：Local owner/)).toBeVisible()
  const rejected = await page.request.post('/api/line/group-notifications', {
    headers: { origin: activityUrl.origin },
    data: {
      action: 'inspect',
      resource: { kind: 'Repository', id: activityUrl.searchParams.get('repository') },
    },
  })
  expect(rejected.status()).toBe(403)
  expect(await rejected.text()).not.toContain('C' + '2'.repeat(32))
})
