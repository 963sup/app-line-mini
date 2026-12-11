import { loginWithLine, readAccountId } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { mockOwnerToken, mockToken } from '../../mocks/config/mock-values.ts'

test('Repository 建立 Issue 並在 Project 收錄與解除後保有來源', async ({ page, baseURL }) => {
  test.setTimeout(60_000)
  const headers = { origin: new URL(baseURL!).origin }
  const projectTitle = '計畫 ' + crypto.randomUUID()
  const repoName = 'source-' + crypto.randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: '建立程式庫' })).toBeVisible({ timeout: 15_000 })
  const subject = await readAccountId(page.request, headers.origin)
  const post = (path: string, data: object) => page.request.post('/api/' + path, { headers, data })
  const created = await post('repository/', { ownerId: subject, name: repoName })
  expect(created.ok()).toBe(true)
  const repositoryId = (await created.json()).repository.id
  expect(
    (
      await post('project/create-project', { title: projectTitle, requestId: crypto.randomUUID() })
    ).ok(),
  ).toBe(true)
  await page.reload()
  await page.getByRole('link', { name: repoName, exact: true }).click()
  const issueTitle = '待確認項目 ' + crypto.randomUUID()
  await page.getByText('New issue', { exact: true }).click()
  await page.getByLabel('Issue 標題').fill(issueTitle)
  await page.getByRole('button', { name: '建立 Issue', exact: true }).click()
  const issue = page.getByRole('button', { name: '#1 ' + issueTitle + ' · 開啟' })
  await issue.click()
  await page.getByRole('button', { name: '加入 Project', exact: true }).click()
  await page
    .getByRole('combobox', { name: 'Project', exact: true })
    .selectOption({ label: projectTitle })
  await page.getByRole('button', { name: '確認收錄' }).click()
  await expect(page.getByRole('status').filter({ hasText: '已加入 Project' })).toBeVisible()
  await page.getByText(projectTitle + ' 的內容', { exact: true }).click()
  const items = page.getByRole('list', { name: projectTitle + ' 的項目' })
  await expect(items).toContainText(issueTitle)
  await items.getByRole('button', { name: '從 Project 移除' }).click()
  await expect(items).toHaveCount(0)
  await expect(issue).toBeVisible()
  await page.getByRole('link', { name: '查看 #1', exact: true }).click()
  await expect(page).toHaveURL(new RegExp('/repositories/[^/]+/' + repositoryId + '/issues/1$'))
  await page.reload()
  await expect(page.getByRole('region', { name: 'Repository Issues' })).toContainText(issueTitle)
  await expect(page.getByRole('button', { name: '建立 Issue' })).toHaveCount(0)
  await page.getByLabel('Issue 留言內容').fill('閉環驗收留言')
  await page.getByRole('button', { name: '新增 Issue 留言' }).click()
  await expect(page.getByText('閉環驗收留言', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '關閉 Issue', exact: true }).click()
  await expect(page.getByRole('button', { name: '重開 Issue' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: '重開 Issue' })).toBeVisible()
  await expect(page.getByText('閉環驗收留言', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '重開 Issue' }).click()
  await expect(page.getByRole('button', { name: '關閉 Issue', exact: true })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Repository', exact: true })
    .getByRole('link', { name: 'Projects', exact: true })
    .click()
  await page
    .getByRole('navigation', { name: 'Repository project tools' })
    .getByRole('link', { name: 'Labels', exact: true })
    .click()
  await expect(page.getByRole('heading', { name: 'Labels', exact: true })).toBeVisible()
  const labels = page.getByRole('region', { name: '儲存庫標籤' })
  await labels.getByRole('button', { name: '新增標籤' }).click()
  await labels.getByLabel('標籤名稱').fill('待檢查')
  await labels.getByRole('button', { name: '儲存標籤' }).click()
  await expect(labels.getByText('待檢查', { exact: true })).toBeVisible()
  const detail =
    '/repositories/' +
    encodeURIComponent(subject) +
    '/' +
    encodeURIComponent(repositoryId) +
    '/issues/1'
  await page.goto(detail)
  const assigned = page.getByRole('region', { name: 'Issue 標籤' })
  await assigned.getByRole('button', { name: '指派 待檢查' }).click()
  await expect(assigned.getByRole('button', { name: '解除 待檢查' })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Repository', exact: true })
    .getByRole('link', { name: 'Projects', exact: true })
    .click()
  await page
    .getByRole('navigation', { name: 'Repository project tools' })
    .getByRole('link', { name: 'Labels', exact: true })
    .click()
  await labels.getByRole('button', { name: '編輯 待檢查' }).click()
  await labels.getByLabel('標籤名稱').fill('已檢查')
  await labels.getByRole('button', { name: '儲存標籤' }).click()
  await expect(labels.getByText('已檢查', { exact: true })).toBeVisible()
  await page.goto(detail)
  await expect(assigned.getByRole('button', { name: '解除 已檢查' })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Repository', exact: true })
    .getByRole('link', { name: 'Projects', exact: true })
    .click()
  await page
    .getByRole('navigation', { name: 'Repository project tools' })
    .getByRole('link', { name: 'Labels', exact: true })
    .click()
  await labels.getByRole('button', { name: '刪除 已檢查', exact: true }).click()
  await labels.getByRole('button', { name: '確認刪除 已檢查' }).click()
  await expect(labels.getByText('尚無標籤。')).toBeVisible()
  await page.goto(detail)
  await expect(assigned.getByText('尚無標籤。')).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Repository', exact: true })
    .getByRole('link', { name: 'Projects', exact: true })
    .click()
  await page
    .getByRole('navigation', { name: 'Repository project tools' })
    .getByRole('link', { name: 'Milestones', exact: true })
    .click()
  const milestones = page.getByRole('region', { name: '儲存庫里程碑' })
  await milestones.getByRole('button', { name: '新增里程碑' }).click()
  await milestones.getByLabel('里程碑名稱').fill('交付')
  await milestones.getByLabel('期限').fill('2027-04-15')
  await milestones.getByRole('button', { name: '儲存里程碑' }).click()
  await expect(milestones.getByRole('heading', { name: '#1 交付' })).toBeVisible()
  await page.goto(detail)
  await page.getByLabel('所屬里程碑').selectOption({ label: '#1 交付' })
  await expect(page.getByLabel('所屬里程碑')).not.toHaveValue('')
  await page
    .getByRole('navigation', { name: 'Repository', exact: true })
    .getByRole('link', { name: 'Projects', exact: true })
    .click()
  await page
    .getByRole('navigation', { name: 'Repository project tools' })
    .getByRole('link', { name: 'Milestones', exact: true })
    .click()
  await milestones.getByRole('button', { name: '關閉 交付' }).click()
  await milestones.getByRole('button', { name: /^已關閉 · / }).click()
  await expect(milestones.getByRole('button', { name: '重開 交付' })).toBeVisible()
  await page.goto(detail)
  await expect(page.getByRole('heading', { name: '#1 ' + issueTitle + ' · 開啟' })).toBeVisible()
  await expect(page.getByLabel('所屬里程碑').locator('option:checked')).toHaveText('#1 交付')
  const source = await page.request.get(
    `/api/repositories/${encodeURIComponent(subject)}/${repositoryId}/issues`,
  )
  expect(await source.json()).toMatchObject({ issues: [{ number: 1, title: issueTitle }] })
})

test('跨所有者收錄重新驗證來源授權並保護 Issue 版本', async ({
  playwright,
  page,
  baseURL,
  request,
}) => {
  const headers = { origin: new URL(baseURL!).origin }
  const other = await playwright.request.newContext({ baseURL, extraHTTPHeaders: headers })
  try {
    const post = (path: string, data: object) => request.post('/api/' + path, { headers, data })
    const memberPost = (path: string, data: object) => other.post('/api/' + path, { data })
    const subject = await loginWithLine(request, headers.origin, mockOwnerToken)
    const memberId = await loginWithLine(other, headers.origin, mockToken)
    const organization = () => 'organization:' + crypto.randomUUID()
    const sourceOrg = organization(),
      projectOrg = organization()
    for (const accountId of [sourceOrg, projectOrg]) {
      expect(
        (
          await post('account/manage-owners', { action: 'create', accountId, name: accountId })
        ).ok(),
      ).toBe(true)
      expect(
        (
          await post('iam/change-owner-eligibility', {
            action: 'add-member',
            accountId,
            userId: memberId,
            expectedVersion: 1,
          })
        ).ok(),
      ).toBe(true)
    }
    const repo = await post('repository/', { name: 'work', ownerId: sourceOrg })
    expect(repo.ok()).toBe(true)
    const repositoryId = (await repo.json()).repository.id
    const ownerIssues = (owner: string) =>
      'repositories/' +
      encodeURIComponent(owner) +
      '/' +
      encodeURIComponent(repositoryId) +
      '/issues/'
    const resourceIssues = ownerIssues(sourceOrg)
    expect(
      (
        await request.get(
          '/api/' + resourceIssues + '?' + new URLSearchParams({ expectedSubject: memberId }),
        )
      ).status(),
    ).toBe(403)
    expect(
      (
        await post(resourceIssues, {
          expectedSubject: memberId,
          title: 'stale session',
          requestId: crypto.randomUUID(),
        })
      ).status(),
    ).toBe(403)

    const project = await post('project/create-project', {
      organizationId: projectOrg,
      title: 'Plan',
      requestId: crypto.randomUUID(),
    })
    expect(project.ok()).toBe(true)
    const projectId = (await project.json()).project.id
    const create = {
      title: 'Source only',
      requestId: crypto.randomUUID(),
    }
    expect((await post(resourceIssues, { ...create, action: 'create' })).status()).toBe(400)
    expect((await request.get('/api/' + resourceIssues + '?detailNumber=1')).status()).toBe(400)
    const pair = await Promise.all([post(resourceIssues, create), post(resourceIssues, create)])
    expect(pair.map((response) => response.status())).toEqual([201, 201])
    const issue = (await pair[0].json()).issue
    expect((await pair[1].json()).issue.id).toBe(issue.id)
    expect((await request.get('/api/' + ownerIssues(projectOrg), { headers })).status()).toBe(404)
    expect(
      (await post(ownerIssues(projectOrg), { ...create, requestId: crypto.randomUUID() })).status(),
    ).toBe(404)
    const resourceCreate = await post(resourceIssues, {
      title: create.title,
      requestId: create.requestId,
    })
    expect(resourceCreate.status()).toBe(201)
    expect((await resourceCreate.json()).issue).toEqual(issue)
    expect((await post(resourceIssues, { ...create, title: 'Changed intent' })).status()).toBe(409)
    const issuePath = '/api/' + resourceIssues + issue.number
    const patch = (data: object) => request.patch(issuePath, { headers, data })
    const assign = { assigneeId: subject, expectedVersion: 1 }
    expect((await other.patch(issuePath, { data: assign })).status()).toBe(403)
    expect((await patch(assign)).status()).toBe(200)
    expect(
      (await other.patch(issuePath, { data: { state: 'closed', expectedVersion: 2 } })).status(),
    ).toBe(403)
    expect((await patch({ state: 'closed', expectedVersion: 1 })).status()).toBe(409)
    expect(
      (await patch({ state: 'closed', state_reason: 'not_planned', expectedVersion: 2 })).status(),
    ).toBe(200)
    expect((await patch({ state: 'open', expectedVersion: 3 })).status()).toBe(200)
    expect((await (await post(resourceIssues, create)).json()).issue).toEqual(issue)
    const comment = { body: 'One shared comment', requestId: crypto.randomUUID() }
    const resourceComment = await post(resourceIssues + issue.number + '/comments', comment)
    expect(resourceComment.status()).toBe(201)
    const replay = await post(resourceIssues + issue.number + '/comments', comment)
    expect(replay.status()).toBe(201)
    expect(await replay.json()).toEqual(await resourceComment.json())
    const readBack = await request.get(issuePath, { headers })
    expect(readBack.status()).toBe(200)
    expect((await readBack.json()).issues).toEqual([
      expect.objectContaining({
        id: issue.id,
        comments: [expect.objectContaining({ body: comment.body })],
      }),
    ])
    const add = { action: 'add', projectId, issueId: issue.id }
    const linked = await Promise.all([
      post('project/manage-issue-items', add),
      post('project/manage-issue-items', add),
    ])
    expect(linked.map((response) => response.status())).toEqual([200, 200])
    const { itemId } = await linked[0].json()
    expect(await linked[1].json()).toMatchObject({ itemId })
    await page.context().addCookies((await request.storageState()).cookies)
    await page.goto('/')
    const rpc = (data: object) =>
      page.evaluate(async (data) => {
        const root = '/src/routes/functions/project/project-item/'
        const { run } = await import(root + 'manage-issue-items.functions.ts')
        return run({ data })
      }, data)
    expect(await rpc(add)).toEqual({ status: 'ok', itemId })
    expect(
      (
        await post('project/manage-issue-items', { action: 'remove', projectId, issueId: issue.id })
      ).status(),
    ).toBe(400)
    const list = async () =>
      (await memberPost('project/list-my-projects', { organizationId: projectOrg })).json()
    expect(await list()).toMatchObject({
      projects: [{ items: [{ id: itemId, issueId: issue.id, kind: 'issue' }] }],
    })
    expect(
      (
        await post('iam/change-owner-eligibility', {
          action: 'remove-member',
          accountId: sourceOrg,
          expectedVersion: 2,
          userId: memberId,
        })
      ).ok(),
    ).toBe(true)
    expect(await list()).toMatchObject({ projects: [{ items: [] }] })
    expect((await other.get(issuePath)).status()).toBe(404)
    expect((await other.get('/api/' + resourceIssues)).status()).toBe(404)
    expect(
      (
        await post('repository/manage', {
          organizationId: sourceOrg,
          id: repositoryId,
          action: 'delete',
        })
      ).status(),
    ).toBe(409)
    const remove = { action: 'remove', projectId, itemId }
    const removed = await post('project/manage-issue-items', remove)
    expect(removed.status()).toBe(200)
    expect(await removed.json()).toEqual({ status: 'ok' })
    expect(await rpc(remove)).toEqual({ status: 'not-found' })
    expect(await (await request.get('/api/' + resourceIssues)).json()).toMatchObject({
      issues: [{ id: issue.id }],
    })
  } finally {
    await other.dispose()
  }
})

test('Issue 預設視圖以登入者與活動欄位篩選並保留在網址', async ({ page, baseURL }) => {
  test.setTimeout(60_000)
  const origin = new URL(baseURL!).origin
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: '建立程式庫' })).toBeVisible({ timeout: 15_000 })
  const subject = await readAccountId(page.request, origin)
  const created = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: subject, name: 'issue-views-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const issuesUrl = '/repositories/' + encodeURIComponent(subject) + '/' + repository.id + '/issues'
  await page.goto(issuesUrl)
  const nav = page.getByRole('navigation', { name: 'Issue views' })
  await expect(nav.getByRole('link')).toHaveText([
    'Issues',
    'Assigned to me',
    'Created by me',
    'Mentioned',
    'Recent activity',
  ])
  const list = page.getByRole('region', { name: 'Repository Issues' })
  for (const title of ['第一筆', '第二筆']) {
    await list.getByText('New issue', { exact: true }).click()
    await list.getByLabel('Issue 標題').fill(title)
    await list.getByRole('button', { name: '建立 Issue' }).click()
    await expect(list.getByRole('button', { name: new RegExp(title + ' · 開啟') })).toBeVisible()
  }
  await expect(list.locator('.issue-row-title')).toHaveText(['第一筆', '第二筆'])
  await list.getByRole('button', { name: '#1 第一筆 · 開啟' }).click()
  await list.getByRole('button', { name: '指派給我' }).click()
  await expect(list.getByRole('button', { name: '解除自己的指派' })).toBeVisible()
  await nav.getByRole('link', { name: 'Assigned to me' }).click()
  await expect(list.getByRole('button', { name: '#1 第一筆 · 開啟' })).toBeVisible()
  await expect(list.getByText('第二筆', { exact: false })).toHaveCount(0)
  await expect(nav.locator('a[aria-current="page"]')).toHaveText('Assigned to me')
  await nav.getByRole('link', { name: 'Created by me' }).click()
  await expect(list.getByRole('button', { name: '#2 第二筆 · 開啟' })).toBeVisible()
  await nav.getByRole('link', { name: 'Mentioned' }).click()
  await expect(list.getByText('沒有符合此條件的 Issue。')).toBeVisible()
  await page.goto(issuesUrl + '/1')
  await page.getByLabel('Issue 留言內容').fill('請確認 @{' + subject + '}')
  await page.getByRole('button', { name: '新增 Issue 留言' }).click()
  await expect(page.getByRole('region', { name: 'Issue 留言' })).toContainText('請確認')
  await page.goto(issuesUrl + '?view=mentioned')
  await expect(list.getByRole('button', { name: '#1 第一筆 · 開啟' })).toBeVisible()
  await nav.getByRole('link', { name: 'Recent activity' }).click()
  await expect(list.locator('.issue-row').first()).toContainText('第一筆')
  await list.getByRole('searchbox', { name: '搜尋 Issue' }).fill('#2')
  await list.getByRole('button', { name: '搜尋', exact: true }).click()
  await page.reload()
  await expect(list.getByRole('button', { name: '#2 第二筆 · 開啟' })).toBeVisible()
  await expect(list.getByText('第一筆', { exact: false })).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await list.getByRole('link', { name: '查看 #2' }).click()
  await expect(list.getByRole('heading', { name: /#2 第二筆/ })).toBeVisible()
  await page.goBack()
  await expect(list.getByRole('searchbox')).toHaveValue('#2')
  await expect(nav.locator('[aria-current=page]')).toHaveText('Recent activity')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  // A large response exercises windowing independently of Firestore write throughput.
  await page.route(/\/api\/repositories\/[^/]+\/[^/]+\/issues(?:\/\d+)?\?/, (route) =>
    route.fulfill({
      json: {
        canManage: false,
        issues: Array.from({ length: 100 }, (_, index) => ({
          id: String(index + 1),
          number: index + 1,
          repositoryId: repository.id,
          title: '工作項目 ' + (index + 1),
          body: '明細',
          version: 1,
          closeReason: null,
          assigneeId: null,
        })),
      },
    }),
  )
  await page.goto(issuesUrl)
  await expect(list.getByRole('button', { name: '#1 工作項目 1 · 開啟' })).toBeVisible()
  expect(await list.locator('.issue-row').count()).toBeLessThan(100)
  await list
    .locator('.issue-row')
    .first()
    .locator('..')
    .locator('..')
    .evaluate((el) => (el.scrollTop = el.scrollHeight))
  await expect(
    list.getByRole('button', { name: '#100 工作項目 100 · 開啟', exact: true }),
  ).toBeVisible()
  await list.getByRole('button', { name: '顯示完整清單' }).click()
  await expect(list.locator('.issue-row')).toHaveCount(100)
})
