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
  const developer = await loginThroughWorkspace(page, baseURL!)

  await page.goto(demoPath)
  const demo = page.getByRole('region', { name: 'Demo 資源' })
  await expect(demo.getByRole('listitem')).toHaveCount(9)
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
  await expect(page.getByText('已加入 Project', { exact: true })).toBeVisible()
  await page.goto(demoPath)
  await playground.getByRole('link', { name: '業務情境' }).click()
  await page.getByRole('link', { name: '開啟 Demo Project' }).click()
  await expect(
    page.locator('.mini-app-content').getByText(issueTitle, { exact: true }),
  ).toBeVisible()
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
  const owner = await loginThroughWorkspace(page, baseURL!, 'Local owner')
  expect(owner).not.toBe(developer)
  const activityUrl = new URL(demoPath, baseURL)
  activityUrl.searchParams.set('playground', 'activity')
  expect(activityUrl.searchParams.get('organization')).toBe(
    activityUrl.searchParams.get('workspace'),
  )
  activityUrl.searchParams.delete('workspace')
  await page.goto(activityUrl.href)
  const activity = page.getByRole('region', { name: '操作與事件', exact: true })
  await expect(
    activity.getByText(`目前登入：Local owner（${owner}）`, { exact: true }),
  ).toBeVisible()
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

test('Playground 完整能力可前往示範資源並查閱 API 入口', async ({ page, baseURL }) => {
  test.setTimeout(90_000)
  const demoPath = execFileSync(process.execPath, ['mocks/firebase/seed-playground.ts'], {
    encoding: 'utf8',
    timeout: 45_000,
  }).trim()
  await loginThroughWorkspace(page, baseURL!)
  await page.goto(demoPath)
  const playground = page.getByRole('navigation', { name: 'Playground' })
  await playground.getByRole('link', { name: '完整能力' }).click()
  const capabilities = page.getByRole('region', { name: '完整能力' })
  await expect(capabilities.getByRole('heading', { level: 2 })).toHaveCount(16)
  await expect(capabilities.getByText('POST /api/automation/follow-ups')).toBeVisible()
  await expect(capabilities.getByText('POST /api/knowledge/entries')).toBeVisible()
  await capabilities.getByRole('link', { name: '檔案上傳、下載與固定版次' }).click()
  await expect(page).toHaveURL((url) => url.pathname.endsWith('/content/files'))
  await page.goBack()
  await expect(capabilities.getByRole('link', { name: '示範正式行程' })).toBeVisible()
})

test('從 Playground 安排跨日行程、處理版本衝突並取消', async ({ page, baseURL }) => {
  test.setTimeout(120_000)
  const demoPath = execFileSync(process.execPath, ['mocks/firebase/seed-playground.ts'], {
    encoding: 'utf8',
    timeout: 45_000,
  }).trim()
  await loginThroughWorkspace(page, baseURL!)
  await page.goto(demoPath)
  await page.getByRole('link', { name: '開啟示範正式行程' }).click()
  const official = page.getByRole('region', { name: '正式行程', exact: true })
  await expect(official.getByText('Demo 跨日交接', { exact: true })).toBeVisible()

  await official.getByRole('button', { name: '安排正式行程', exact: true }).click()
  await official.getByLabel('行程標題').fill('驗收跨日交接')
  await official.getByLabel('開始（UTC）').fill('2027-02-01T23:00:00Z')
  await official.getByLabel('結束（UTC）').fill('2027-02-02T01:00:00Z')
  await official.getByRole('button', { name: '儲存正式行程' }).click()
  await expect(official.getByText('驗收跨日交接', { exact: true })).toBeVisible()
  const id = await official.getByLabel('正式行程 ID').inputValue()

  await official.getByRole('button', { name: '改期', exact: true }).click()
  const url = new URL(page.url())
  const change = {
    action: 'reschedule',
    ownerId: url.searchParams.get('workspace'),
    repositoryId: url.searchParams.get('repository'),
    id,
    version: 1,
    startsAt: Date.parse('2027-02-01T22:00:00Z'),
    endsAt: Date.parse('2027-02-02T02:00:00Z'),
  }
  const staleSession = await page.request.post('/api/schedule/appointments', {
    headers: { origin: url.origin },
    data: { ...change, expectedSubject: 'different-session' },
  })
  expect(staleSession.status()).toBe(403)
  const concurrent = await page.request.post('/api/schedule/appointments', {
    headers: { origin: url.origin },
    data: change,
  })
  expect((await concurrent.json()).status).toBe('ok')
  await official.getByRole('button', { name: '儲存正式行程' }).click()
  await expect(official.getByRole('alert')).toContainText('conflict')
  await official.getByRole('button', { name: '查閱正式行程' }).click()
  await expect(official.getByText('2027-02-02T02:00:00.000Z')).toBeVisible()

  await official.getByRole('button', { name: '改期', exact: true }).click()
  await official.getByLabel('結束（UTC）').fill('2027-02-02T03:00:00Z')
  await official.getByRole('button', { name: '儲存正式行程' }).click()
  await expect(official.getByText('2027-02-02T03:00:00.000Z')).toBeVisible()
  await official.getByRole('button', { name: '取消正式行程' }).click()
  await expect(official.getByText('已取消', { exact: true })).toBeVisible()

  url.searchParams.set('appointment', id)
  await page.goto(url.href)
  await expect(official.getByText('已取消', { exact: true })).toBeVisible()
})

test('業務工具按資源執行組織生命週期', async ({ page, baseURL }) => {
  test.setTimeout(120_000)
  await loginThroughWorkspace(page, baseURL!)
  await page.goto(new URL('/tools', baseURL!).href)
  const organization = page.getByRole('region', { name: '組織', exact: true })
  const enterprise = page.getByRole('region', { name: '企業', exact: true })
  await expect(organization).toBeVisible()
  await expect(enterprise).toBeVisible()
  await organization.getByText('建立', { exact: true }).click()
  await organization.getByRole('button', { name: '建立組織', exact: true }).click()
  const name = 'Tools organization ' + crypto.randomUUID()
  await organization.getByLabel('組織名稱').fill(name)
  await organization.getByRole('button', { name: '確認建立組織', exact: true }).click()
  const target = organization.getByLabel('選擇組織')
  await expect(target.locator('option').filter({ hasText: name })).toHaveCount(1)
  await target.selectOption({ label: name })
  await organization.getByText('更新名稱', { exact: true }).click()
  const updated = name + ' updated'
  await organization.getByLabel('名稱', { exact: true }).fill(updated)
  await organization.getByRole('button', { name: '儲存名稱', exact: true }).click()
  await expect(target.locator('option').filter({ hasText: updated })).toHaveCount(1)
  await organization.getByText('刪除', { exact: true }).click()
  await expect(organization.getByRole('button', { name: '確認刪除' })).toBeDisabled()
  await organization.getByLabel('輸入「' + updated + '」確認刪除').fill(updated)
  await organization.getByRole('button', { name: '確認刪除' }).click()
  await expect(target.locator('option').filter({ hasText: updated })).toHaveCount(0)
})
