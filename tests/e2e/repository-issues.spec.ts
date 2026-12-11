import { openScopedPage, readAccountId, scopedTest as test } from '../support/browser-firebase.ts'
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
    const source = await page.request.get(
      `/api/repositories/${encodeURIComponent(subject)}/${repositoryId}/issues`,
    )
    expect(await source.json()).toMatchObject({ issues: [{ number: 1, title: issueTitle }] })
  },
)
