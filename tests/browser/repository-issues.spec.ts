import { loginWithLine, readAccountId } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { mockOwnerToken, mockToken } from '../../mocks/config/mock-values.ts'

test('Repository 建立 Issue 並在 Project 收錄與解除後保有來源', async ({ page, baseURL }) => {
  const headers = { origin: new URL(baseURL!).origin }
  const projectTitle = '計畫 ' + crypto.randomUUID()
  const repoName = 'source-' + crypto.randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: '建立 Repository' })).toBeVisible()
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
  await page.getByRole('navigation', { name: 'Repository', exact: true }).getByRole('link', { name: 'Projects', exact: true }).click()
  await page.getByRole('navigation', { name: 'Repository project tools' }).getByRole('link', { name: 'Labels', exact: true }).click()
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
  await page.getByRole('navigation', { name: 'Repository', exact: true }).getByRole('link', { name: 'Projects', exact: true }).click()
  await page.getByRole('navigation', { name: 'Repository project tools' }).getByRole('link', { name: 'Labels', exact: true }).click()
  await labels.getByRole('button', { name: '編輯 待檢查' }).click()
  await labels.getByLabel('標籤名稱').fill('已檢查')
  await labels.getByRole('button', { name: '儲存標籤' }).click()
  await expect(labels.getByText('已檢查', { exact: true })).toBeVisible()
  await page.goto(detail)
  await expect(assigned.getByRole('button', { name: '解除 已檢查' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Repository', exact: true }).getByRole('link', { name: 'Projects', exact: true }).click()
  await page.getByRole('navigation', { name: 'Repository project tools' }).getByRole('link', { name: 'Labels', exact: true }).click()
  await labels.getByRole('button', { name: '刪除 已檢查', exact: true }).click()
  await labels.getByRole('button', { name: '確認刪除 已檢查' }).click()
  await expect(labels.getByText('尚無標籤。')).toBeVisible()
  await page.goto(detail)
  await expect(assigned.getByText('尚無標籤。')).toBeVisible()
  await page.getByRole('navigation', { name: 'Repository', exact: true }).getByRole('link', { name: 'Projects', exact: true }).click()
  await page.getByRole('navigation', { name: 'Repository project tools' }).getByRole('link', { name: 'Milestones', exact: true }).click()
  const milestones = page.getByRole('region', { name: '儲存庫里程碑' })
  await milestones.getByRole('button', { name: '新增里程碑' }).click()
  await milestones.getByLabel('里程碑名稱').fill('交付')
  await milestones.getByLabel('期限').fill('2027-04-15')
  await milestones.getByRole('button', { name: '儲存里程碑' }).click()
  await expect(milestones.getByRole('heading', { name: '#1 交付' })).toBeVisible()
  await page.goto(detail)
  await page.getByLabel('所屬里程碑').selectOption({ label: '#1 交付' })
  await expect(page.getByLabel('所屬里程碑')).not.toHaveValue('')
  await page.getByRole('navigation', { name: 'Repository', exact: true }).getByRole('link', { name: 'Projects', exact: true }).click()
  await page.getByRole('navigation', { name: 'Repository project tools' }).getByRole('link', { name: 'Milestones', exact: true }).click()
  await milestones.getByRole('button', { name: '關閉 交付' }).click()
  await expect(milestones.getByRole('button', { name: '重開 交付' })).toBeVisible()
  await page.goto(detail)
  await expect(page.getByRole('heading', { name: '#1 ' + issueTitle + ' · 開啟' })).toBeVisible()
  await expect(page.getByLabel('所屬里程碑').locator('option:checked')).toHaveText('#1 交付')
  const source = await post('repository/list-issues', { repositoryId })
  expect(await source.json()).toMatchObject({ issues: [{ number: 1, title: issueTitle }] })
})

test('跨所有者收錄重新驗證來源授權並保護 Issue 版本', async ({ playwright, baseURL, request }) => {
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
    expect(
      (await post('repository/list-issues', { repositoryId, expectedSubject: memberId })).status(),
    ).toBe(403)
    expect(
      (
        await post('repository/manage-issue', {
          action: 'create',
          repositoryId,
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
      action: 'create',
      repositoryId,
      title: 'Source only',
      requestId: crypto.randomUUID(),
    }
    const pair = await Promise.all([
      post('repository/manage-issue', create),
      post('repository/manage-issue', create),
    ])
    expect(pair.map((response) => response.status())).toEqual([200, 200])
    const issue = (await pair[0].json()).issue
    expect((await pair[1].json()).issue.id).toBe(issue.id)
    expect(
      (await post('repository/manage-issue', { ...create, title: 'Changed intent' })).status(),
    ).toBe(409)
    const assign = {
      action: 'assign',
      repositoryId,
      id: issue.id,
      expectedVersion: 1,
      assigneeId: subject,
    }
    expect((await memberPost('repository/manage-issue', assign)).status()).toBe(403)
    expect((await post('repository/manage-issue', assign)).status()).toBe(200)
    expect(
      (
        await post('repository/manage-issue', {
          action: 'close',
          repositoryId,
          id: issue.id,
          expectedVersion: 1,
          reason: 'completed',
        })
      ).status(),
    ).toBe(409)
    expect(
      (
        await post('repository/manage-issue', {
          action: 'close',
          repositoryId,
          id: issue.id,
          expectedVersion: 2,
          reason: 'not_planned',
        })
      ).status(),
    ).toBe(200)
    expect(
      (
        await post('repository/manage-issue', {
          action: 'reopen',
          repositoryId,
          id: issue.id,
          expectedVersion: 3,
        })
      ).status(),
    ).toBe(200)
    expect((await (await post('repository/manage-issue', create)).json()).issue).toEqual(issue)
    const add = { action: 'add', projectId, issueId: issue.id }
    const linked = await Promise.all([
      post('project/manage-issue-items', add),
      post('project/manage-issue-items', add),
    ])
    expect(linked.map((response) => response.status())).toEqual([200, 200])
    const { itemId } = await linked[0].json()
    expect(await linked[1].json()).toMatchObject({ itemId })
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
    expect((await memberPost('repository/list-issues', { repositoryId })).status()).toBe(404)
    expect(
      (
        await post('repository/manage', {
          organizationId: sourceOrg,
          id: repositoryId,
          action: 'delete',
        })
      ).status(),
    ).toBe(409)
    expect(
      (await post('project/manage-issue-items', { action: 'remove', projectId, itemId })).ok(),
    ).toBe(true)
    expect(await (await post('repository/list-issues', { repositoryId })).json()).toMatchObject({
      issues: [{ id: issue.id }],
    })
  } finally {
    await other.dispose()
  }
})
