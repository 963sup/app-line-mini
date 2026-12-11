import { expect } from '@playwright/test'
import { openScopedPage, readAccountId, scopedTest as test } from '../support/browser-firebase.ts'

/** Labels and milestones depend on an existing Issue, not on the Issue creation UI. */
test(
  'Issue 標籤及里程碑的操作、重讀與來源一致性',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(60_000)
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0]!)
    const subject = await readAccountId(page.request, origin)
    const headers = { origin }
    const created = await page.request.post('/api/repository/', {
      headers,
      data: { ownerId: subject, name: 'issue-relations-' + crypto.randomUUID() },
    })
    expect(created.ok()).toBe(true)
    const repositoryId = (await created.json()).repository.id
    const issueTitle = '待確認項目 ' + crypto.randomUUID()
    const resource =
      '/repositories/' +
      encodeURIComponent(subject) +
      '/' +
      encodeURIComponent(repositoryId) +
      '/issues'
    const issue = await page.request.post('/api' + resource + '/', {
      headers,
      data: { title: issueTitle, requestId: crypto.randomUUID() },
    })
    expect(issue.status()).toBe(201)
    await page.goto(resource + '/1')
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
  },
)
