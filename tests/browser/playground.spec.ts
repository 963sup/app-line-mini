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
  await page
    .getByRole('navigation', { name: 'Repository', exact: true })
    .getByRole('link', { name: 'Issues', exact: true })
    .click()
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
  await expect(capabilities.getByRole('heading', { level: 2 })).toHaveCount(17)
  await expect(capabilities.getByRole('heading', { name: 'Points · 企業積分帳本' })).toBeVisible()
  await expect(capabilities.getByRole('heading', { name: 'Finance · 財務管理' })).toBeVisible()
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

test('業務工具 Content 檔案可建立、追加版次與下載', async ({ page, baseURL }) => {
  test.setTimeout(120_000)
  const demo = new URL(
    execFileSync(process.execPath, ['mocks/firebase/seed-playground.ts'], {
      encoding: 'utf8',
      timeout: 45_000,
    }).trim(),
    baseURL!,
  )
  await loginThroughWorkspace(page, baseURL!)
  const tools = new URL('/tools', baseURL!)
  tools.searchParams.set('workspace', demo.searchParams.get('organization')!)
  await page.goto(tools.href)

  const files = page
    .getByRole('region', { name: 'Content', exact: true })
    .getByRole('region', { name: '檔案', exact: true })
  const target = files.getByLabel('目標儲存庫')
  await expect(target).toHaveCount(0)
  await files.getByRole('button', { name: '直接操作' }).click()
  await target.selectOption({ label: 'demo-repository' })

  const title = 'Tools file ' + crypto.randomUUID()
  const original = Buffer.from('原始證據')
  await files.getByRole('button', { name: 'New file' }).click()
  await files.getByLabel('檔案名稱').fill(title)
  await files.getByLabel('上傳檔案').setInputFiles({
    name: 'original.txt',
    mimeType: 'text/plain',
    buffer: original,
  })
  await files.getByRole('button', { name: '建立檔案' }).click()
  const created = files.getByRole('button', { name: title, exact: true })
  await created.click()
  await files.getByLabel('新版本檔案').setInputFiles({
    name: 'revision.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('新證據'),
  })
  await files.getByRole('button', { name: '追加版本' }).click()
  await expect(files.getByRole('link', { name: '下載 revision.txt' })).toBeVisible()

  await target.selectOption('')
  await expect(files.getByRole('button', { name: '返回檔案清單' })).toHaveCount(0)
  await target.selectOption({ label: 'demo-repository' })
  await created.click()
  await expect(files.getByRole('link', { name: '下載 revision.txt' })).toBeVisible()
  await files.getByRole('button', { name: '版本 1', exact: true }).click()
  const download = files.getByRole('link', { name: '下載 original.txt' })
  await expect(download).toBeVisible()
  const downloaded = await page.request.get((await download.getAttribute('href'))!)
  expect(downloaded.status()).toBe(200)
  expect(await downloaded.body()).toEqual(original)
})

test('業務工具 Project 直接操作專案、項目、視圖與連結', async ({ page, baseURL }) => {
  test.setTimeout(90_000)
  page.setDefaultTimeout(15_000)
  const demo = new URL(
    execFileSync(process.execPath, ['mocks/firebase/seed-playground.ts'], {
      encoding: 'utf8',
      timeout: 45_000,
    }).trim(),
    baseURL!,
  )
  await loginThroughWorkspace(page, baseURL!)
  const tools = new URL('/tools', baseURL!)
  tools.searchParams.set('workspace', demo.searchParams.get('organization')!)
  await page.goto(tools.href)
  const project = page.getByRole('region', { name: 'Project', exact: true })
  const lifecycle = project.getByRole('region', { name: '專案', exact: true })
  await lifecycle.getByRole('button', { name: '直接操作' }).click()
  await lifecycle.getByRole('button', { name: '建立專案', exact: true }).click()

  const name = 'Playground Project ' + crypto.randomUUID()
  const dialog = page.getByRole('dialog', { name: '建立專案' })
  await dialog.getByLabel('專案名稱').fill(name)
  await dialog.getByRole('button', { name: '建立專案', exact: true }).click()
  await lifecycle.getByRole('button', { name: '更新名稱', exact: true }).click()
  const renamed = name + ' updated'
  await lifecycle.getByLabel('專案名稱').fill(renamed)
  await lifecycle.getByRole('button', { name: '儲存名稱' }).click()
  await expect(
    lifecycle.getByLabel('目標專案').locator('option', { hasText: renamed }),
  ).toHaveCount(1)

  await lifecycle.getByRole('button', { name: '關閉', exact: true }).click()
  await lifecycle.getByRole('button', { name: '關閉專案', exact: true }).click()
  await expect(lifecycle.getByText(/已關閉/)).toBeVisible()
  await lifecycle.getByRole('button', { name: '重新開啟', exact: true }).click()
  await lifecycle.getByRole('button', { name: '重新開啟專案', exact: true }).click()
  await expect(lifecycle.getByText(/開啟中/)).toBeVisible()

  const items = project.getByRole('region', { name: '專案項目', exact: true })
  await items.getByRole('button', { name: '直接操作' }).click()
  await items.getByLabel('目標專案').selectOption({ label: renamed })
  await items.getByLabel('草稿標題').fill('Playground draft')
  await items.getByRole('button', { name: '建立草稿' }).click()
  await items.getByRole('button', { name: '封存項目', exact: true }).click()
  await items.getByRole('button', { name: '查閱封存項目' }).click()
  await items.getByRole('button', { name: 'Playground draft', exact: true }).click()
  await items.getByRole('button', { name: '還原項目', exact: true }).click()
  await items.getByRole('button', { name: '查閱進行中項目' }).click()
  await expect(items.getByRole('button', { name: 'Playground draft', exact: true })).toBeVisible()

  const views = project.getByRole('region', { name: '專案視圖', exact: true })
  await views.getByRole('button', { name: '直接操作' }).click()
  await views.getByLabel('目標專案').selectOption({ label: renamed })
  await views.getByRole('button', { name: '新增視圖' }).click()
  await views.getByLabel('視圖名稱').fill('Playground view')
  await views.getByRole('button', { name: '建立表格視圖' }).click()
  await expect(views.getByRole('button', { name: '儲存視圖' })).toBeVisible()
  await views.getByRole('button', { name: '刪除視圖', exact: true }).click()
  await views.getByRole('button', { name: '確認刪除視圖', exact: true }).click()
  await expect(
    views.getByLabel('已儲存視圖').locator('option', { hasText: 'Playground view' }),
  ).toHaveCount(0)

  const links = project.getByRole('region', { name: '專案儲存庫連結', exact: true })
  await links.getByRole('button', { name: '直接操作' }).click()
  await links.getByLabel('目標專案').selectOption({ label: renamed })
  await links.getByRole('button', { name: '連結 demo-repository', exact: true }).click()
  await links.getByRole('button', { name: '解除連結 demo-repository', exact: true }).click()
  await expect(
    links.getByRole('button', { name: '連結 demo-repository', exact: true }),
  ).toBeVisible()

  await lifecycle.getByRole('button', { name: '刪除', exact: true }).click()
  await lifecycle.getByRole('button', { name: '刪除專案', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: '確認刪除' }).click()
  await expect(
    lifecycle.getByLabel('目標專案').locator('option', { hasText: renamed }),
  ).toHaveCount(0)
  await expect(page).toHaveURL(tools.href)
})

test('業務工具 Project 待辦以個人與儲存庫作用域獨立執行', async ({ page, baseURL }) => {
  test.setTimeout(90_000)
  page.setDefaultTimeout(15_000)
  const demo = new URL(
    execFileSync(process.execPath, ['mocks/firebase/seed-playground.ts'], {
      encoding: 'utf8',
      timeout: 45_000,
    }).trim(),
    baseURL!,
  )
  await loginThroughWorkspace(page, baseURL!)
  const tools = new URL('/tools', baseURL!)
  tools.searchParams.set('workspace', demo.searchParams.get('organization')!)
  await page.goto(tools.href)
  const project = page.getByRole('region', { name: 'Project', exact: true })
  const personal = project.getByRole('region', { name: '個人待辦', exact: true })
  await personal.getByRole('button', { name: '直接操作' }).click()

  const title = 'Playground task ' + crypto.randomUUID()
  await personal.getByRole('button', { name: '建立待辦', exact: true }).click()
  await personal.getByLabel('名稱', { exact: true }).fill(title)
  await personal.getByRole('button', { name: '建立', exact: true }).click()
  const ownTask = personal.getByRole('listitem').filter({ hasText: title })
  await ownTask.getByRole('button', { name: '編輯', exact: true }).click()
  await personal.getByLabel('日期', { exact: true }).fill('2026-12-15')
  await personal.getByRole('button', { name: '儲存修改' }).click()
  await expect(ownTask.getByText('2026-12-15')).toBeVisible()
  await ownTask.getByRole('button', { name: '完成', exact: true }).click()
  await expect(ownTask.getByText('已完成', { exact: true })).toBeVisible()
  await ownTask.getByRole('button', { name: '重新開啟', exact: true }).click()
  await expect(ownTask.getByRole('button', { name: '完成', exact: true })).toBeVisible()

  const repository = project.getByRole('region', { name: '待辦', exact: true })
  await repository.getByRole('button', { name: '直接操作' }).click()
  await repository.getByLabel('目標儲存庫').selectOption({ label: 'demo-repository' })
  await repository.getByRole('button', { name: '建立待辦', exact: true }).click()
  await expect(repository.getByText(title, { exact: true })).toHaveCount(0)
  await repository.getByLabel('名稱', { exact: true }).fill(title)
  await repository.getByRole('button', { name: '建立', exact: true }).click()
  const repositoryTask = repository.getByRole('listitem').filter({ hasText: title })
  await repositoryTask.getByRole('button', { name: '結案', exact: true }).click()
  await expect(repositoryTask.getByText('已結案', { exact: true })).toBeVisible()
  await expect(repositoryTask.getByRole('button', { name: '重新開啟' })).toHaveCount(0)
  await ownTask.getByRole('button', { name: '刪除', exact: true }).click()
  await expect(ownTask).toHaveCount(0)
  await expect(repositoryTask).toBeVisible()
})
