import { loginWithLine, readAccountId } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { mockOwnerToken } from '../../mocks/config/mock-values.ts'

test('組織 Owner 從側欄建立並在設定重新命名及刪除空程式庫', async ({ page, request, baseURL }) => {
  // This lifecycle covers multiple full page loads; each step keeps its normal assertion deadline.
  test.slow()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  const workspace = page.getByRole('button', { name: /^切換帳戶，/ })
  await expect(workspace).toBeVisible()
  const headers = { origin: new URL(baseURL!).origin }
  const organizationId = 'organization:' + crypto.randomUUID()
  const organizationName = 'Repository 管理 ' + crypto.randomUUID()
  const organization = await page.request.post('/api/account/manage-owners', {
    headers,
    data: { action: 'create', accountId: organizationId, name: organizationName },
  })
  expect(organization.ok()).toBe(true)
  const member = await loginWithLine(request, headers.origin, mockOwnerToken)
  const membership = await page.request.post('/api/iam/change-owner-eligibility', {
    headers,
    data: {
      action: 'add-member',
      accountId: organizationId,
      expectedVersion: 1,
      userId: member,
    },
  })
  expect(membership.ok()).toBe(true)

  await page.goto('/?' + new URLSearchParams({ workspace: organizationId }))
  await expect(workspace).toHaveAccessibleName('切換帳戶，' + organizationName)
  await page.getByRole('button', { name: '建立 Repository', exact: true }).click()
  const name = 'sidebar-' + crypto.randomUUID()
  await page.getByLabel('程式庫名稱').fill(name)
  await page.getByRole('button', { name: '建立', exact: true }).click()
  const original = page.getByRole('link', { name, exact: true })
  await expect(original).toBeVisible()
  const listUrl = '/api/repository/?' + new URLSearchParams({ ownerId: organizationId })
  const listing = await page.request.get(listUrl)
  expect(listing.ok()).toBe(true)
  const { repositories } = await listing.json()
  expect(repositories).toEqual([{ id: expect.any(String), name }])
  const [{ id }] = repositories
  const memberWrite = (action: 'rename' | 'delete') =>
    request.post('/api/repository/manage', {
      headers,
      data: { action, organizationId, id, name: 'unauthorized' },
    })
  expect((await memberWrite('rename')).status()).toBe(403)
  expect((await memberWrite('delete')).status()).toBe(403)

  const title = 'Linked Project ' + crypto.randomUUID()
  const created = await page.request.post('/api/project/create-project', {
    headers,
    data: { organizationId, title, requestId: crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  await original.click()
  await page.getByRole('button', { name: '加星 · 0' }).click()
  await expect(page.getByRole('button', { name: '取消星標 · 1' })).toBeVisible()
  await page.getByRole('link', { name: '我的 Profile' }).click()
  await page.getByRole('link', { name: 'Stars', exact: true }).click()
  const starred = page.getByRole('region', { name: '已加星的儲存庫' })
  await starred.getByRole('link', { name }).click()
  await page.getByRole('button', { name: '取消星標 · 1' }).click()
  await expect(page.getByRole('button', { name: '加星 · 0' })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Repository', exact: true })
    .getByRole('link', { name: 'Projects' })
    .click()
  const links = page.getByRole('region', { name: '專案連結' })
  await links.getByLabel('可連結的專案').selectOption({ label: title })
  await links.getByRole('button', { name: '連結專案' }).click()
  await expect(links.getByRole('link', { name: title })).toBeVisible()
  await page.reload()
  await links.getByRole('link', { name: title }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await page.goBack()
  await links.getByRole('button', { name: '解除連結' }).click()
  await expect(links.getByText('尚無可見的專案連結。')).toBeVisible()
  await page.reload()
  await expect(links.getByLabel('可連結的專案').locator('option', { hasText: title })).toHaveCount(
    1,
  )
  await page.getByRole('link', { name: '設定', exact: true }).click()
  await page.getByRole('button', { name: '重新命名', exact: true }).click()
  const renamed = name + '-renamed'
  await page.getByLabel('新名稱').fill(renamed)
  await page.getByRole('button', { name: '儲存名稱', exact: true }).click()
  const updated = page.getByRole('link', { name: renamed, exact: true })
  await expect(updated).toBeVisible()
  await expect(original).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: renamed, exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Repository 設定' })).toBeVisible()
  expect((await (await page.request.get(listUrl)).json()).repositories).toEqual([
    { id, name: renamed },
  ])

  await page.getByRole('button', { name: '封存 Repository', exact: true }).click()
  await page.getByRole('button', { name: '確認封存' }).click()
  await expect(page.getByText('此 Repository 已封存，來源內容為唯讀。')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: '重新命名' })).toBeDisabled()
  const archivedWrite = await page.request.post('/api/repository/manage-issue', {
    headers,
    data: {
      action: 'create',
      repositoryId: id,
      title: 'Archive must reject writes',
      requestId: crypto.randomUUID(),
    },
  })
  expect(archivedWrite.status()).toBe(409)
  await page.getByRole('button', { name: '解除封存 Repository', exact: true }).click()
  await page.getByRole('button', { name: '確認解除封存' }).click()
  await expect(page.getByRole('button', { name: '重新命名' })).toBeEnabled()

  const deleteButton = page.getByRole('button', { name: '刪除 Repository', exact: true })
  await deleteButton.click()
  await page.getByRole('button', { name: '取消', exact: true }).click()
  await expect(updated).toBeVisible()
  await deleteButton.click()
  await page.getByRole('button', { name: '確認刪除', exact: true }).click()
  await expect(updated).toHaveCount(0)
  await expect(page).not.toHaveURL(/\/repositories\//)
  await expect(page.getByRole('button', { name: '建立 Repository', exact: true })).toBeEnabled()
  expect((await (await page.request.get(listUrl)).json()).repositories).toEqual([])
  expect(
    (
      await page.request.post('/api/repository/list-issues', {
        headers,
        data: { repositoryId: id },
      })
    ).status(),
  ).toBe(404)
})

test('Firestore 訂閱尚未就緒時仍可建立程式庫，連線後讀回', async ({ page }) => {
  let resume: () => void
  const subscription = new Promise<void>((resolve) => { resume = resolve })
  await page.route(/google\.firestore\.v1\.Firestore\/Listen\/channel/, async (route) => {
    await subscription
    await route.continue()
  })
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  const create = page.getByRole('button', { name: '建立 Repository', exact: true })
  await create.click()
  const name = 'fallback-' + crypto.randomUUID()
  await page.getByLabel('程式庫名稱').fill(name)
  await page.getByRole('button', { name: '建立', exact: true }).click()
  await expect(page.getByLabel('程式庫名稱')).toHaveCount(0)
  await expect(page.getByText(name, { exact: true })).toHaveCount(0)
  resume!()
  await expect(page.getByText(name, { exact: true })).toBeVisible()
})

test('Documents 建立後可追加版本並從穩定位置回讀歷史', async ({ page }) => {
  const title = 'Evidence-' + crypto.randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  const create = page.getByRole('button', { name: '建立 Repository', exact: true })
  await create.click()
  await page.getByLabel('程式庫名稱').fill(title)
  await page.getByRole('button', { name: '建立', exact: true }).click()
  await page.getByRole('link', { name: title, exact: true }).click()
  await page.getByRole('link', { name: 'Documents', exact: true }).click()
  await page.getByLabel('文件名稱').fill('版本驗收')
  await page.getByLabel('文件內容', { exact: true }).fill('原始內容')
  await page.getByRole('button', { name: '建立文件' }).click()
  await page.getByRole('link', { name: '版本驗收', exact: true }).click()
  await page.getByLabel('新版本內容').fill('修訂內容')
  await page.getByRole('button', { name: '追加版本' }).click()
  await expect(page.getByText('版本 2', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.locator('pre').filter({ hasText: '修訂內容' })).toBeVisible()
  await page.getByText('版本 1', { exact: true }).click()
  await expect(page.locator('pre').filter({ hasText: '原始內容' })).toBeVisible()
})

test('Contracts 直接登錄已生效基準並連回證據版本', async ({ page }) => {
  const name = 'Contracts-' + crypto.randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('button', { name: '建立 Repository', exact: true }).click()
  await page.getByLabel('程式庫名稱').fill(name)
  await page.getByRole('button', { name: '建立', exact: true }).click()
  await page.getByRole('link', { name, exact: true }).click()
  await page.getByRole('link', { name: 'Documents', exact: true }).click()
  const repositoryId = decodeURIComponent(new URL(page.url()).pathname.split('/')[3]!)
  const created = await page.request.post('/api/repository/manage-issue', {
    headers: { origin: new URL(page.url()).origin },
    data: { action: 'create', repositoryId, title: '交付工作', requestId: crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  await page.getByLabel('文件名稱').fill('簽署文件')
  await page.getByLabel('文件內容', { exact: true }).fill('已簽署')
  await page.getByRole('button', { name: '建立文件' }).click()
  await page.getByRole('link', { name: '簽署文件' }).click()
  await page.getByLabel('新版本內容').fill('新修訂')
  await page.getByRole('button', { name: '追加版本' }).click()
  await expect(page.getByText('版本 2', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Contracts', exact: true }).click()
  for (const [label, value] of Object.entries({
    合約名稱: '供應合約',
    當事人一: '甲方',
    當事人二: '乙方',
    生效條款: '已簽署',
    履約標的: '交付設備',
    數量: '1',
    單位: '套',
    '總價（最小貨幣單位）': '100',
    貨幣代碼: 'TWD',
    交付條件: '交付',
    驗收條件: '核對內容',
  }))
    await page.getByLabel(label, { exact: true }).fill(value)
  await page.getByRole('button', { name: '新增履約標的' }).click()
  const additional = page.getByRole('group', { name: '履約標的 2', exact: true })
  for (const [label, value] of Object.entries({
    履約標的: '獨立服務',
    數量: '2',
    單位: '次',
    '總價（最小貨幣單位）': '50',
    貨幣代碼: 'TWD',
    交付條件: '排程',
    驗收條件: '服務紀錄',
  }))
    await additional.getByLabel(label, { exact: true }).fill(value)
  await page.getByLabel('證據文件').selectOption({ label: '簽署文件' })
  await page.getByLabel('證據版本').selectOption({ label: '版本 1' })
  await page.getByRole('button', { name: '登錄合約' }).click()
  await page.getByRole('link', { name: '供應合約', exact: true }).click()
  await page.reload()
  await expect(page.getByText('生效基準 1 · 甲方／乙方')).toBeVisible()
  await expect(page.getByText('驗收：核對內容')).toBeVisible()
  await expect(page.getByText('驗收：服務紀錄')).toBeVisible()
  const delivery = page.getByRole('listitem').filter({ hasText: '交付設備' })
  await delivery.getByLabel('同庫 Issue 編號').fill('1')
  await delivery.getByRole('button', { name: '連結工作' }).click()
  const issue = page.getByRole('link', { name: '#1 交付工作' })
  await expect(issue).toBeVisible()
  await page.reload()
  await issue.click()
  await expect(page).toHaveURL(/issues\/1$/)
  const second = await page.request.post('/api/repository/manage-issue', {
    headers: { origin: new URL(page.url()).origin },
    data: { action: 'create', repositoryId, title: '驗證工作', requestId: crypto.randomUUID() },
  })
  expect(second.ok()).toBe(true)
  const graph = page.getByRole('region', { name: 'Issue 關係' })
  await graph.getByLabel('同庫編號或 Issue 網址').fill('2')
  await graph.getByRole('button', { name: '連結 Issue' }).click()
  await expect(graph.getByRole('link', { name: '#2 驗證工作' })).toBeVisible()
  await page.reload()
  await graph.getByRole('link', { name: '#2 驗證工作' }).click()
  await expect(graph.getByRole('link', { name: '#1 交付工作' })).toBeVisible()
  await page.goBack()
  expect(
    (
      await page.request.post('/api/repository/manage-issue', {
        headers: { origin: new URL(page.url()).origin },
        data: { action: 'create', repositoryId, title: '新父項', requestId: crypto.randomUUID() },
      })
    ).ok(),
  ).toBe(true)
  await graph.getByLabel('新父議題編號或網址').fill('3')
  await graph.getByRole('button', { name: '移動子議題' }).click()
  await expect(graph.getByText('尚無可見工作關係。')).toBeVisible()
  const issueUrl = page.url()
  await page.goto(issueUrl.replace(/issues\/1$/, 'issues/3'))
  await expect(graph.getByRole('link', { name: '#2 驗證工作' })).toBeVisible()
  await graph.getByLabel('新父議題編號或網址').fill('1')
  await graph.getByRole('button', { name: '移動子議題' }).click()
  await expect(graph.getByText('尚無可見工作關係。')).toBeVisible()
  await page.goBack()
  await graph.getByRole('button', { name: '解除關係' }).click()
  await expect(graph.getByText('尚無可見工作關係。')).toBeVisible()
  const evidence = page.getByRole('region', { name: 'Issue 證據' })
  await evidence.getByLabel('證據文件').selectOption({ label: '簽署文件' })
  await evidence.getByLabel('證據版本').selectOption({ label: '版本 1' })
  await evidence.getByRole('button', { name: '引用版本' }).click()
  const revision = evidence.getByRole('link', { name: '簽署文件 · 版本 1' })
  await expect(revision).toBeVisible()
  await page.reload()
  await revision.click()
  await expect(page.locator('pre').filter({ hasText: '已簽署' })).toBeVisible()
  await page.goBack()
  await evidence.getByRole('button', { name: '解除引用' }).click()
  await expect(evidence.getByText('尚無證據引用。')).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: '解除追溯' }).click()
  await expect(delivery.getByText('尚無關聯工作。')).toBeVisible()
  await page.getByRole('link', { name: /查看文件版本/ }).click()
  await expect(page.locator('pre').filter({ hasText: '已簽署' })).toBeVisible()
})

test('Actions 由 Repository 頁籤進入並可直接重新載入', async ({ page }) => {
  const name = 'Actions-' + crypto.randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('button', { name: '建立 Repository', exact: true }).click()
  await page.getByLabel('程式庫名稱').fill(name)
  await page.getByRole('button', { name: '建立', exact: true }).click()
  await page.getByRole('link', { name, exact: true }).click()
  const actions = page
    .getByRole('navigation', { name: 'Repository' })
    .getByRole('link', { name: 'Actions', exact: true })
  await actions.click()
  await expect(page).toHaveURL(/\/actions$/)
  await expect(page.getByRole('heading', { name: 'Actions', exact: true })).toBeVisible()
  await page.reload()
  await expect(actions).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Actions', exact: true })).toBeVisible()
  await expect(page.getByText('工作流程與執行紀錄尚未開放。')).toBeVisible()
})

test('Wiki 頁面經正式入口建立、修訂、重開舊版本', async ({ page }) => {
  const name = 'wiki-' + crypto.randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('button', { name: '建立 Repository', exact: true }).click()
  await page.getByLabel('程式庫名稱').fill(name)
  await page.getByRole('button', { name: '建立', exact: true }).click()
  await page.getByRole('link', { name, exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Repository', exact: true })
    .getByRole('link', { name: 'Wiki', exact: true })
    .click()
  await page.getByLabel('Wiki 路徑').fill('Guide')
  await page.getByLabel('頁面內容').fill('第一版')
  await page.getByRole('button', { name: '建立 Wiki 頁面' }).click()
  await page.getByRole('link', { name: 'guide', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'guide', exact: true })).toBeVisible()
  await page.getByLabel('頁面內容').fill('第二版')
  await page.getByRole('button', { name: '儲存 Wiki 修訂' }).click()
  await page.getByRole('link', { name: '上一版本' }).click()
  await page.reload()
  const historyUrl = page.url()
  await expect(page.locator('pre')).toHaveText('第一版')
  await expect(page.getByRole('button', { name: '儲存 Wiki 修訂' })).toHaveCount(0)
  await page.getByRole('link', { name: '最新版本' }).click()
  await expect(page.locator('pre')).toHaveText('第二版')
  await page.getByLabel('新 Wiki 路徑').fill('manual')
  await page.getByRole('button', { name: '變更 Wiki 路徑' }).click()
  await expect(page.getByRole('heading', { name: 'manual', exact: true })).toBeVisible()
  await page.goto(historyUrl)
  await expect(page.locator('pre')).toHaveText('第一版')
  await page.getByRole('link', { name: '最新版本' }).click()
  await expect(page).toHaveURL(/wiki\/manual$/)
  await expect(page.locator('pre')).toHaveText('第二版')
})

test('討論分類、獨立編號、留言、答案與標籤從同庫重讀', async ({ page }) => {
  const name = 'discuss-' + crypto.randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('button', { name: '建立 Repository', exact: true }).click()
  await page.getByLabel('程式庫名稱').fill(name)
  await page.getByRole('button', { name: '建立', exact: true }).click()
  await page.getByRole('link', { name, exact: true }).click()
  await page.getByRole('link', { name: 'Labels', exact: true }).click()
  await page.getByRole('button', { name: '新增標籤' }).click()
  await page.getByLabel('標籤名稱').fill('問答')
  await page.getByRole('button', { name: '儲存標籤' }).click()
  await expect(page.getByRole('button', { name: '編輯 問答' })).toBeVisible()
  await page.getByRole('link', { name: 'Discussions', exact: true }).click()
  await page.getByLabel('分類名稱').fill('使用問題')
  await page.getByLabel('討論形式').selectOption('question')
  await page.getByRole('button', { name: '建立分類' }).click()
  await page.getByLabel('討論標題').fill('設定問題')
  await page.getByLabel('討論內容').fill('如何設定？')
  await page.getByRole('button', { name: '發起討論' }).click()
  await page.getByRole('link', { name: '#1 設定問題' }).click()
  await page.getByLabel('留言內容').fill('從設定頁開始。')
  await page.getByRole('button', { name: '新增留言' }).click()
  await page.getByRole('button', { name: '採納答案', exact: true }).click()
  await expect(page.getByText('已採納的答案')).toBeVisible()
  const tags = page.getByRole('region', { name: '討論標籤' })
  await tags.getByRole('button', { name: '指派 問答' }).click()
  await expect(tags.getByRole('button', { name: '解除 問答' })).toBeVisible()
  await page.getByRole('button', { name: '關閉討論' }).click()
  await expect(page.getByRole('button', { name: '重開討論' })).toBeVisible()
  await page.reload()
  await expect(page.getByText('已採納的答案')).toBeVisible()
  await expect(tags.getByRole('button', { name: '解除 問答' })).toBeVisible()
  await expect(page.getByLabel('留言內容')).toHaveCount(0)
})

test('所有者公開與撤銷兩種容器，移轉 Repository 後舊網址不再揭露標題', async ({
  page,
  request,
  browser,
  baseURL,
}) => {
  test.slow()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: '建立 Repository', exact: true })).toBeVisible()
  const subject = await readAccountId(page.request, new URL(baseURL!).origin)
  const headers = { origin: new URL(baseURL!).origin }
  const owner = 'organization:' + crypto.randomUUID()
  expect(
    (
      await page.request.post('/api/account/manage-owners', {
        headers,
        data: { action: 'create', accountId: owner, name: '移轉 ' + crypto.randomUUID() },
      })
    ).ok(),
  ).toBe(true)
  const repoTitle = 'repo-' + crypto.randomUUID(),
    projectTitle = 'project-' + crypto.randomUUID()
  const repo = await page.request.post('/api/repository/', {
    headers,
    data: { ownerId: owner, name: repoTitle },
  })
  const project = await page.request.post('/api/project/create-project', {
    headers,
    data: { organizationId: owner, title: projectTitle, requestId: crypto.randomUUID() },
  })
  expect(repo.ok()).toBe(true)
  expect(project.ok()).toBe(true)
  const id = (await repo.json()).repository.id,
    number = (await project.json()).project.number
  const guest = await browser.newContext({ baseURL })
  try {
    const reader = await guest.newPage()
    for (const [kind, url, params, title] of [
      [
        'Project',
        '/projects/' + owner + '/' + number,
        new URLSearchParams({ ownerId: owner, number: String(number) }),
        projectTitle,
      ],
      [
        'Repository',
        '/repositories/' + owner + '/' + id,
        new URLSearchParams({ ownerId: owner, id }),
        repoTitle,
      ],
    ] as const) {
      const endpoint = '/api/' + kind.toLowerCase() + '/read-public-container?' + params
      const read = async () => (await request.get(endpoint)).json()
      expect(await read()).toEqual({ status: 'not-found' })
      await page.goto(url + '/settings')
      await page.getByRole('button', { name: '公開 ' + kind + ' 摘要' }).click()
      await expect(page.getByRole('button', { name: '設為私人 ' + kind })).toBeVisible()
      expect(await read()).toEqual({ status: 'ok', container: { title } })
      await reader.goto(url)
      await expect(reader.getByRole('heading', { name: title })).toBeVisible()
      await expect(reader.getByRole('navigation', { name: kind, exact: true })).toHaveCount(0)
      await page.getByRole('button', { name: '設為私人 ' + kind }).click()
      await expect(page.getByRole('button', { name: '公開 ' + kind + ' 摘要' })).toBeVisible()
      expect(await read()).toEqual({ status: 'not-found' })
      await reader.reload()
      await expect(
        reader.getByRole('button', { name: '使用 LINE 登入', exact: true }),
      ).toBeVisible()
      await expect(reader.getByRole('heading', { name: title })).toHaveCount(0)
    }
    await page.getByRole('button', { name: '移轉 Repository', exact: true }).click()
    await page.getByLabel('目的所有者 ID').selectOption(subject)
    await page.getByRole('button', { name: '確認移轉' }).click()
    await expect(page).toHaveURL(new RegExp('/' + subject + '/' + id + '/settings$'))
    await page.reload()
    await expect(page.getByRole('heading', { name: repoTitle })).toBeVisible()
    await page.goto('/repositories/' + owner + '/' + id)
    await expect(page.getByText('找不到可存取的 Repository。')).toBeVisible()
  } finally {
    await guest.close()
  }
})
