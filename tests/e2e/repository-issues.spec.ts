import {
  openScopedPage,
  readAccountId,
  scopeBrowserContext,
  scopedTest as test,
} from '../support/browser-firebase.ts'
import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

async function returnToForeground(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
}

test(
  'Repository 建立 Issue 並在 Project 收錄與解除後保有來源',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(60_000)
    const headers = { origin: new URL(baseURL!).origin }
    const projectTitle = '計畫 ' + crypto.randomUUID()
    const repoName = 'source-' + crypto.randomUUID()
    await openScopedPage(page, headers.origin, actorScope[0])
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
      .getByRole('navigation', { name: '儲存庫', exact: true })
      .getByRole('link', { name: '議題', exact: true })
      .click()
    await page.getByText('New issue', { exact: true }).click()
    await page.getByLabel('Issue 標題').fill(issueTitle)
    await page.getByRole('button', { name: '建立 Issue', exact: true }).click()
    const issue = page.getByRole('button', { name: '#1 ' + issueTitle + ' · 開啟' })
    await issue.click()
    await page.getByRole('button', { name: '加入 Project', exact: true }).click()
    await page
      .getByRole('combobox', { name: '專案', exact: true })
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
    const resource = `/api/repositories/${encodeURIComponent(subject)}/${repositoryId}/issues`
    const another = await page.request.post(resource, {
      headers,
      data: { title: 'Different issue', requestId: crypto.randomUUID() },
    })
    expect(another.status()).toBe(201)
    const detail = await page.request.get(resource + '/1')
    expect(detail.ok()).toBe(true)
    expect((await detail.json()).issues.map((entry: { number: number }) => entry.number)).toEqual([
      1,
    ])
    const updatedList = await page.request.get(resource)
    expect(
      (await updatedList.json()).issues.map((entry: { number: number }) => entry.number),
    ).toEqual([2, 1])
    expect((await page.request.get(resource + '/3')).status()).toBe(404)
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
  await openScopedPage(page, origin, owner)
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
        userId: member.accountId,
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
    await openScopedPage(memberPage, origin, member)
    await page.goto(path + '/issues/1')
    const timeline = page.getByRole('list', { name: 'Issue 時間軸' })
    await expect(
      page
        .getByRole('region', { name: 'Repository Issues' })
        .getByText(/Moderation issue/)
        .first(),
    ).toBeVisible()
    const posted = await memberPage.request.post('/api' + path + '/issues/1/comments', {
      headers,
      data: { body: 'Member issue comment', requestId: crypto.randomUUID() },
    })
    expect(posted.status()).toBe(201)
    await returnToForeground(page)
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
    const thread = page.getByRole('list', { name: '討論留言', exact: true })
    await returnToForeground(page)
    await expect(thread.getByText('Member discussion comment', { exact: true })).toBeVisible()
    await expect(thread.getByText('編輯／刪除討論留言', { exact: true })).toHaveCount(0)
    await thread.getByRole('button', { name: '管理留言', exact: true }).click()
    await thread.getByRole('button', { name: '確認管理者移除討論留言' }).click()
    await expect(thread.getByText('留言已由管理者移除', { exact: true })).toBeVisible()
    await page.reload()
    await expect(thread.getByText('留言已由管理者移除', { exact: true })).toBeVisible()
    await expect(thread.getByText('Member discussion comment', { exact: true })).toHaveCount(0)
    await returnToForeground(memberPage)
    await expect(memberPage.getByText('留言已由管理者移除', { exact: true })).toBeVisible()
    await memberPage.reload()
    await expect(memberPage.getByText('留言已由管理者移除', { exact: true })).toBeVisible()
  } finally {
    await memberContext.close()
  }
})

test(
  'Issue 內容編輯保留來源身分、前版與工作狀態並接收新增提及',
  { tag: '@isolated' },
  async ({ page, browser, baseURL, actorScope, scope }) => {
    test.setTimeout(120_000)
    const origin = new URL(baseURL!).origin
    const headers = { origin }
    const [owner, member] = actorScope
    await openScopedPage(page, origin, owner)
    const organizationId = 'organization:' + crypto.randomUUID()
    const post = (path: string, data: object) =>
      page.request.post('/api/' + path, { headers, data })
    expect(
      (
        await post('account/manage-owners', {
          action: 'create',
          accountId: organizationId,
          name: 'edit-' + crypto.randomUUID(),
        })
      ).ok(),
    ).toBe(true)
    expect(
      (
        await post('iam/change-owner-eligibility', {
          action: 'add-member',
          accountId: organizationId,
          userId: member.accountId,
          expectedVersion: 1,
        })
      ).ok(),
    ).toBe(true)
    const repository = await post('repository/', {
      ownerId: organizationId,
      name: 'edit-' + crypto.randomUUID(),
    })
    expect(repository.ok()).toBe(true)
    const repositoryId = (await repository.json()).repository.id
    const path =
      '/repositories/' + encodeURIComponent(organizationId) + '/' + repositoryId + '/issues'
    const requestId = crypto.randomUUID()
    const created = await post(path.slice(1), {
      title: 'Original issue',
      body: 'Original content',
      requestId,
    })
    expect(created.status()).toBe(201)
    const { issue } = await created.json()
    await page.goto(path + '/1')
    const region = page.getByRole('region', { name: 'Repository Issues' })
    await expect(region.getByRole('heading', { name: '#1 Original issue · 開啟' })).toBeVisible()
    await region.getByRole('button', { name: '編輯 Issue', exact: true }).click()
    await region.getByLabel('Issue 新標題').fill('Edited issue')
    await region.getByLabel('Issue 新本文').fill('Mention @{' + member.accountId + '}')
    await region.getByRole('button', { name: '儲存 Issue 內容' }).click()
    await expect(region.getByRole('heading', { name: '#1 Edited issue · 開啟' })).toBeVisible()
    await expect(
      region.getByRole('list', { name: 'Issue 時間軸' }).getByText('編輯 Issue · 內容版次 2'),
    ).toBeVisible()
    await page.reload()
    await region.getByText('Issue 內容修訂紀錄', { exact: true }).click()
    await expect(region.getByText('Original content', { exact: true })).toBeVisible()
    const rejected = await page.request.patch('/api' + path + '/1', {
      headers,
      data: { title: 'Stale', body: '', expectedContentRevision: 1 },
    })
    expect(rejected.status()).toBe(409)
    const reread = await page.request.get('/api' + path + '/1')
    expect(await reread.json()).toMatchObject({
      issues: [{ id: issue.id, title: 'Edited issue', contentRevision: 2, version: 1 }],
    })
    const recipient = await browser.newContext({ baseURL: origin })
    try {
      await scopeBrowserContext(recipient, origin, scope)
      const other = await recipient.newPage()
      await openScopedPage(other, origin, member)
      await other.goto('/?view=notifications#inbox')
      await expect(
        other
          .getByRole('listitem')
          .filter({ has: other.getByRole('link', { name: '#1 Edited issue', exact: true }) }),
      ).toContainText('提及你')
      await other.goto(path + '/1')
      await expect(other.getByRole('heading', { name: '#1 Edited issue · 開啟' })).toBeVisible()
      await expect(other.getByRole('button', { name: '編輯 Issue', exact: true })).toHaveCount(0)
    } finally {
      await recipient.close()
    }
  },
)

test(
  'Discussion 公告發布、修訂、版本已讀及撤回',
  { tag: '@isolated' },
  async ({ page, browser, baseURL, actorScope, scope }) => {
    test.setTimeout(90_000)
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    // Organization repositories expose the existing Maintain role; personal repositories only grant Write.
    const ownerId = 'organization:' + crypto.randomUUID()
    const organization = await page.request.post('/api/account/manage-owners', {
      headers: { origin },
      data: { action: 'create', accountId: ownerId, name: 'Announcement roles' },
    })
    expect(organization.ok()).toBe(true)
    const result = await page.request.post('/api/repository/', {
      headers: { origin },
      data: { ownerId, name: 'announcements-' + crypto.randomUUID() },
    })
    expect(result.ok()).toBe(true)
    const id = (await result.json()).repository.id
    const path = '/repositories/' + encodeURIComponent(ownerId) + '/' + id + '/discussions'
    await page.goto(path)
    await page.getByText('New category', { exact: true }).click()
    await page.getByLabel('分類名稱').fill('News')
    await page.getByLabel('討論形式').selectOption('announcement')
    await page.getByRole('button', { name: '建立分類' }).click()
    await page.getByText('New discussion', { exact: true }).click()
    await page.getByLabel('討論標題').fill('Release notice')
    await page.getByLabel('討論內容').fill('First revision')
    await page.getByRole('button', { name: '發起討論' }).click()
    await page.getByRole('link', { name: '#1 Release notice' }).click()
    await expect(
      page
        .getByRole('article', { name: '討論本文', exact: true })
        .getByText('First revision', { exact: true }),
    ).toBeVisible()
    // Real source query must not grant publication controls to a Write collaborator.
    const collaborator = actorScope[1]
    const grant = async (role: 'write' | 'maintain', version: number) =>
      page.request.post('/api/repository/manage-access', {
        headers: { origin },
        data: {
          ownerId,
          repositoryId: id,
          action: 'set-role',
          uid: collaborator.accountId,
          role,
          version,
        },
      })
    expect((await grant('write', 0)).ok()).toBe(true)
    const context = await browser.newContext({ baseURL: origin })
    try {
      await scopeBrowserContext(context, origin, scope)
      const other = await context.newPage()
      await openScopedPage(other, origin, collaborator)
      await other.goto(path)
      await expect(other.getByRole('link', { name: '#1 Release notice' })).toBeVisible()
      await expect(other.getByRole('button', { name: 'New discussion', exact: true })).toHaveCount(
        0,
      )
      await other.goto(path + '/1')
      await expect(other.getByRole('article', { name: '討論本文' })).toContainText('First revision')
      await expect(other.getByRole('button', { name: '撤回公告', exact: true })).toHaveCount(0)
      await other.getByLabel('留言內容').fill('Writer may comment')
      await other.getByRole('button', { name: '新增留言' }).click()
      await expect(other.getByText('Writer may comment', { exact: true })).toBeVisible()
      expect((await grant('maintain', 1)).ok()).toBe(true)
      await other.goto(path)
      await expect(other.getByRole('button', { name: 'New discussion', exact: true })).toBeVisible()
      await other.goto(path + '/1')
      await expect(other.getByRole('button', { name: '撤回公告', exact: true })).toBeVisible()
    } finally {
      await context.close()
    }
    await page.getByRole('button', { name: '標為已讀' }).click()
    await expect(page.getByText('已讀', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByText('已讀', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: '修訂', exact: true }).first().click()
    await page.getByLabel('討論標題', { exact: true }).fill('Release revised')
    await page.getByRole('textbox', { name: '討論本文', exact: true }).fill('Second revision')
    await page.locator('[data-operation-id="repository.discussionAnnouncement.revise"]').click()
    await expect(page.getByRole('heading', { name: '#1 Release revised' })).toBeVisible()
    await expect(page.getByRole('button', { name: '標為已讀' })).toBeVisible()
    await page.getByRole('button', { name: '撤回公告', exact: true }).first().click()
    await page.locator('[data-operation-id="repository.discussionAnnouncement.withdraw"]').click()
    await expect(page.getByText('Second revision', { exact: true })).toHaveCount(0)
    await page.goto(path)
    await expect(page.getByRole('link', { name: '#1 Release revised' })).toHaveCount(0)
    await page.goto(path + '/1')
    await expect(page.getByText('Second revision', { exact: true })).toHaveCount(0)
  },
)

test(
  'Milestone 期限訂閱從來源頁進入個人提醒並取消',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(90_000)
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    const subject = await readAccountId(page.request, origin)
    const repo = await page.request.post('/api/repository/', {
      headers: { origin },
      data: { ownerId: subject, name: 'reminder-' + crypto.randomUUID() },
    })
    expect(repo.ok()).toBe(true)
    const id = (await repo.json()).repository.id
    const path = '/repositories/' + encodeURIComponent(subject) + '/' + id + '/milestones'
    await page.goto(path)
    await page.getByRole('button', { name: '新增里程碑' }).click()
    await page.getByLabel('里程碑名稱').fill('Release deadline')
    await page.getByLabel('期限', { exact: true }).fill('2027-01-15')
    await page.getByRole('button', { name: '儲存里程碑' }).click()
    const row = page.getByRole('article').filter({ hasText: 'Release deadline' })
    await row.getByRole('button', { name: '來源期限提醒' }).click()
    await row.getByRole('button', { name: '訂閱期限提醒' }).click()
    await expect(row.getByRole('button', { name: '取消期限提醒' })).toBeVisible()
    await page.goto('/reminders')
    const list = page.getByRole('region', { name: '來源期限提醒' })
    await expect(list).toHaveCount(1)
    await expect(list.getByRole('link', { name: 'Release deadline' })).toBeVisible()
    await expect(list.getByRole('article').filter({ hasText: 'Release deadline' })).toContainText(
      '2027-01-15',
    )
    await page.reload()
    await expect(list.getByRole('link', { name: 'Release deadline' })).toBeVisible()
    await list
      .getByRole('article')
      .filter({ hasText: 'Release deadline' })
      .getByRole('button', { name: '取消期限提醒' })
      .click()
    await expect(list.getByRole('link', { name: 'Release deadline' })).toHaveCount(0)
    await page.goto(path)
    await row.getByRole('button', { name: '來源期限提醒' }).click()
    await expect(row.getByRole('button', { name: '訂閱期限提醒' })).toBeVisible()
  },
)

test(
  'Calendar 與 Announcements 使用 Repository 來源操作',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.slow()
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    const subject = await readAccountId(page.request, origin)
    const name = 'source-tools-' + crypto.randomUUID()
    const result = await page.request.post('/api/repository/', {
      headers: { origin },
      data: { ownerId: subject, name },
    })
    expect(result.ok()).toBe(true)
    const id = (await result.json()).repository.id
    const path = '/repositories/' + encodeURIComponent(subject) + '/' + id
    await page.goto('/tools/calendar')
    const scope = page.getByRole('region', { name: '直接管理事項' })
    await scope.getByLabel('業務儲存庫').selectOption(id)
    const milestones = scope.getByRole('region', { name: '儲存庫里程碑' })
    await milestones.getByRole('button', { name: '新增里程碑' }).click()
    await milestones.getByLabel('里程碑名稱').fill('Shared milestone')
    await milestones.getByLabel('期限', { exact: true }).fill('2027-02-04')
    await milestones.getByRole('button', { name: '儲存里程碑' }).click()
    await expect(
      milestones.getByRole('article').filter({ hasText: 'Shared milestone' }),
    ).toBeVisible()
    await expect(
      scope
        .getByRole('region', { name: 'Actions 排程與執行' })
        .getByRole('heading', { name: '工作流程觸發條件' }),
    ).toBeVisible()
    await page.goto(path + '/milestones')
    await expect(page.getByRole('article').filter({ hasText: 'Shared milestone' })).toContainText(
      '2027-02-04',
    )

    await page.goto(path + '/discussions')
    await page.getByText('New category', { exact: true }).click()
    await page.getByLabel('分類名稱').fill('General')
    await page.getByRole('button', { name: '建立分類' }).click()
    await page.getByText('New discussion', { exact: true }).click()
    await page.getByLabel('討論標題').fill('Not an announcement')
    await page.getByLabel('討論內容').fill('Open discussion')
    await page.getByRole('button', { name: '發起討論' }).click()
    await expect(page.getByRole('link', { name: '#1 Not an announcement' })).toBeVisible()

    await page.goto('/tools/announcements')
    await scope.getByLabel('業務儲存庫').selectOption(id)
    const announcements = scope.getByRole('region', { name: 'Discussion 協作公告' })
    await expect(announcements.getByText('Not an announcement')).toHaveCount(0)
    await announcements.getByText('New category', { exact: true }).click()
    await announcements.getByLabel('分類名稱').fill('News')
    await expect(announcements.getByLabel('討論形式')).toHaveCount(0)
    await announcements.getByRole('button', { name: '建立分類' }).click()
    await announcements.getByText('New discussion', { exact: true }).click()
    await announcements.getByLabel('討論標題').fill('Shared announcement')
    await announcements.getByLabel('討論內容').fill('Source publication')
    await announcements.getByRole('button', { name: '發起討論' }).click()
    await announcements.getByRole('button', { name: '#2 Shared announcement' }).click()
    await expect(
      announcements
        .getByRole('article', { name: '討論本文', exact: true })
        .getByText('Source publication', { exact: true }),
    ).toBeVisible()
    await announcements.getByRole('button', { name: '標為已讀' }).click()
    await expect(announcements.getByText('已讀', { exact: true })).toBeVisible()
    await page.goto(path + '/discussions/2')
    await expect(page.getByRole('heading', { name: '#2 Shared announcement' })).toBeVisible()
    await expect(page.getByText('已讀', { exact: true })).toBeVisible()
  },
)

test(
  '全域清單回到前景後顯示新庫、空庫的第一筆議題與新專案',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(60000)
    const headers = { origin: new URL(baseURL!).origin }
    const actor = actorScope[0]
    await openScopedPage(page, headers.origin, actor)
    const post = (path: string, data: object) =>
      page.request.post('/api/' + path, { headers, data })
    const empty = async (section: string) => {
      await page.goto('/browse/' + section)
      await expect(page.getByText('沒有符合條件的資源', { exact: true })).toBeVisible()
    }
    const name = 'live-' + crypto.randomUUID()
    await empty('repositories')
    const created = await post('repository/', { ownerId: actor.accountId, name })
    expect(created.ok()).toBe(true)
    const { repository } = await created.json()
    await returnToForeground(page)
    await expect(page.getByRole('link', { name: new RegExp(name) }).first()).toBeVisible()
    await empty('issues')
    const title = 'issue-' + crypto.randomUUID()
    expect(
      (
        await post(
          'repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id + '/issues',
          { requestId: crypto.randomUUID(), title },
        )
      ).ok(),
    ).toBe(true)
    await returnToForeground(page)
    await expect(page.getByRole('link', { name: new RegExp(title) })).toBeVisible()
    await empty('projects')
    const project = 'plan-' + crypto.randomUUID()
    expect(
      (
        await post('project/create-project', { requestId: crypto.randomUUID(), title: project })
      ).ok(),
    ).toBe(true)
    await returnToForeground(page)
    await expect(page.getByRole('link', { name: new RegExp(project) }).first()).toBeVisible()
  },
)
