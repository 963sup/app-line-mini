import {
  openScopedPage,
  readAccountId,
  scopeBrowserContext,
  scopedTest as test,
} from '../support/browser-firebase.ts'
import { expect } from '@playwright/test'

test(
  'Repository 建立 Issue 並在 Project 收錄與解除後保有來源',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(60_000)
    const headers = { origin: new URL(baseURL!).origin }
    const projectTitle = '計畫 ' + crypto.randomUUID()
    const repoName = 'source-' + crypto.randomUUID()
    await openScopedPage(page, headers.origin, actorScope[0]!)
    const subject = await readAccountId(page.request, headers.origin)
    const post = (path: string, data: object) =>
      page.request.post('/api/' + path, { headers, data })
    const created = await post('repository/', { ownerId: subject, name: repoName })
    expect(created.ok()).toBe(true)
    const repositoryId = (await created.json()).repository.id
    expect(
      (
        await post('project/create-project', {
          title: projectTitle,
          requestId: crypto.randomUUID(),
        })
      ).ok(),
    ).toBe(true)
    await page.reload()
    await page.getByRole('link', { name: repoName, exact: true }).click()
    const issueTitle = '待確認項目 ' + crypto.randomUUID()
    await page
      .getByRole('navigation', { name: 'Repository', exact: true })
      .getByRole('link', { name: 'Issues', exact: true })
      .click()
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
    const timeline = page.getByRole('list', { name: 'Issue 時間軸' })
    await expect(timeline.getByText('關閉 Issue · 完成', { exact: true })).toBeVisible()
    await expect(timeline.locator('time')).toHaveCount(2)
    await page.getByRole('button', { name: '重開 Issue' }).click()
    await expect(page.getByRole('button', { name: '關閉 Issue', exact: true })).toBeVisible()
    await expect(timeline.getByText('重開 Issue', { exact: true })).toBeVisible()
    const source = await page.request.get(
      `/api/repositories/${encodeURIComponent(subject)}/${repositoryId}/issues`,
    )
    expect(await source.json()).toMatchObject({ issues: [{ number: 1, title: issueTitle }] })
  },
)

/** Both collaboration resources enforce source moderation in the real UI and preserve author identity. */
test('管理者分別移除 Issue 與 Discussion 的他人留言', async ({
  page,
  browser,
  baseURL,
  actorScope,
  scope,
}) => {
  test.setTimeout(90_000)
  const origin = new URL(baseURL!).origin
  const headers = { origin }
  const [owner, member] = actorScope
  await openScopedPage(page, origin, owner!)
  const organizationId = 'organization:' + crypto.randomUUID()
  const post = (path: string, data: object) => page.request.post('/api/' + path, { headers, data })
  expect(
    (
      await post('account/manage-owners', {
        action: 'create',
        accountId: organizationId,
        name: 'moderation-' + crypto.randomUUID(),
      })
    ).ok(),
  ).toBe(true)
  expect(
    (
      await post('iam/change-owner-eligibility', {
        action: 'add-member',
        accountId: organizationId,
        userId: member!.accountId,
        expectedVersion: 1,
      })
    ).ok(),
  ).toBe(true)
  const created = await post('repository/', {
    ownerId: organizationId,
    name: 'moderation-' + crypto.randomUUID(),
  })
  expect(created.ok()).toBe(true)
  const repoId = (await created.json()).repository.id as string
  const path =
    '/repositories/' + encodeURIComponent(organizationId) + '/' + encodeURIComponent(repoId)
  const issue = await post(path.slice(1) + '/issues/', {
    title: 'Moderation issue',
    requestId: crypto.randomUUID(),
  })
  expect(issue.status()).toBe(201)
  const memberContext = await browser.newContext({ baseURL: origin })
  try {
    // The manually created context has its own real session and synthetic Actor, never the owner's cookies.
    await scopeBrowserContext(memberContext, origin, scope)
    const memberPage = await memberContext.newPage()
    await openScopedPage(memberPage, origin, member!)
    const posted = await memberPage.request.post('/api' + path + '/issues/1/comments', {
      headers,
      data: { body: 'Member issue comment', requestId: crypto.randomUUID() },
    })
    expect(posted.status()).toBe(201)
    await page.goto(path + '/issues/1')
    const timeline = page.getByRole('list', { name: 'Issue 時間軸' })
    await expect(timeline.getByText('Member issue comment', { exact: true })).toBeVisible()
    await expect(timeline.getByText('編輯／刪除 Issue 留言', { exact: true })).toHaveCount(0)
    await timeline.getByRole('button', { name: '管理留言', exact: true }).click()
    await timeline.getByRole('button', { name: '確認管理者移除 Issue 留言' }).click()
    await expect(timeline.getByText('留言已由管理者移除', { exact: true })).toBeVisible()
    await page.reload()
    await expect(timeline.getByText('留言已由管理者移除', { exact: true })).toBeVisible()
    await expect(timeline.getByText('Member issue comment', { exact: true })).toHaveCount(0)

    await page.goto(path + '/discussions')
    await page.getByText('New category', { exact: true }).click()
    await page.getByLabel('分類名稱').fill('Moderation')
    await page.getByRole('button', { name: '建立分類' }).click()
    await page.getByText('New discussion', { exact: true }).click()
    await page.getByLabel('討論標題').fill('Moderation discussion')
    await page.getByLabel('討論內容').fill('Discuss')
    await page.getByRole('button', { name: '發起討論' }).click()
    await page.getByRole('link', { name: '#1 Moderation discussion' }).click()
    await memberPage.goto(path + '/discussions/1')
    await memberPage.getByLabel('留言內容').fill('Member discussion comment')
    await memberPage.getByRole('button', { name: '新增留言' }).click()
    await expect(memberPage.getByText('Member discussion comment', { exact: true })).toBeVisible()
    await expect(memberPage.getByRole('button', { name: '管理留言', exact: true })).toHaveCount(0)
    await page.reload()
    const thread = page.getByRole('list', { name: '討論留言', exact: true })
    await expect(thread.getByText('Member discussion comment', { exact: true })).toBeVisible()
    await expect(thread.getByText('編輯／刪除討論留言', { exact: true })).toHaveCount(0)
    await thread.getByRole('button', { name: '管理留言', exact: true }).click()
    await thread.getByRole('button', { name: '確認管理者移除討論留言' }).click()
    await expect(thread.getByText('留言已由管理者移除', { exact: true })).toBeVisible()
    await page.reload()
    await expect(thread.getByText('留言已由管理者移除', { exact: true })).toBeVisible()
    await expect(thread.getByText('Member discussion comment', { exact: true })).toHaveCount(0)
    await memberPage.reload()
    await expect(memberPage.getByText('留言已由管理者移除', { exact: true })).toBeVisible()
  } finally {
    await memberContext.close()
  }
})
