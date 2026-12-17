import {
  loginThroughWorkspace,
  loginWithLine,
  openScopedPage,
  scopeBrowserContext,
  scopedTest,
} from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'

scopedTest(
  'None、團隊 Read 與撤權一致套用於 Repository、Issue 與 Project',
  { tag: '@isolated' },
  async ({ page, browser, request, baseURL, actorScope, scope }) => {
    test.setTimeout(90_000)
    const headers = { origin: new URL(baseURL!).origin }
    const ownerPost = (path: string, data: object) =>
      page.request.post('/api/' + path, { headers, data })
    const memberPost = (path: string, data: object) =>
      request.post('/api/' + path, { headers, data })
    await openScopedPage(page, headers.origin, actorScope[0])
    const toggle = page.getByRole('button', { name: /^切換帳戶，/ })
    await expect(toggle).toBeVisible()
    const member = await loginWithLine(request, headers.origin, actorScope[1].token)
    const organizationId = 'organization:' + crypto.randomUUID()
    const teamId = organizationId + '/' + crypto.randomUUID()
    const organizationName = '授權測試 ' + crypto.randomUUID()
    const repoName = 'restricted-issue-' + crypto.randomUUID()
    const manage = (fields: object) =>
      ownerPost('repository/manage-access', { organizationId, ...fields })
    const manageTeam = (fields: object) =>
      ownerPost('account/manage-teams', { accountId: organizationId, teamId, ...fields })
    const changeMembership = (fields: object) =>
      ownerPost('iam/change-team-membership', {
        accountId: organizationId,
        teamId,
        userId: member,
        ...fields,
      })
    expect(
      (
        await ownerPost('account/manage-owners', {
          action: 'create',
          accountId: organizationId,
          name: organizationName,
        })
      ).ok(),
    ).toBe(true)
    expect(
      (
        await ownerPost('iam/change-owner-eligibility', {
          action: 'add-member',
          accountId: organizationId,
          expectedVersion: 1,
          userId: member,
        })
      ).ok(),
    ).toBe(true)
    expect(
      (await manageTeam({ action: 'create', name: '來源讀者', expectedVersion: 2 })).ok(),
    ).toBe(true)
    const repository = await ownerPost('repository/', { ownerId: organizationId, name: repoName })
    expect(repository.ok()).toBe(true)
    const repositoryId = (await repository.json()).repository.id
    const issuesPath = `repositories/${encodeURIComponent(organizationId)}/${repositoryId}/issues`
    const issue = await ownerPost(issuesPath, {
      requestId: crypto.randomUUID(),
      title: '受限工作',
    })
    expect(issue.ok()).toBe(true)
    const { id: issueId, number: issueNumber } = (await issue.json()).issue
    const project = await memberPost('project/create-project', {
      title: 'Team access check',
      requestId: crypto.randomUUID(),
    })
    expect(project.ok()).toBe(true)
    const { id: projectId, number: projectNumber } = (await project.json()).project

    const repositories = async () =>
      (
        await (
          await request.get('/api/repository/?' + new URLSearchParams({ ownerId: organizationId }))
        ).json()
      ).repositories
    const issues = () => request.get('/api/' + issuesPath)
    const items = async (filter: { projectNumber?: number } = {}) => {
      const { projects } = await (await memberPost('project/list-my-projects', filter)).json()
      return projects.find((entry: { id: string }) => entry.id === projectId)?.items
    }
    expect(await repositories()).toContainEqual({ id: repositoryId, name: repoName })
    expect(
      (
        await memberPost('repository/manage-access', { organizationId, action: 'inspect' })
      ).status(),
    ).toBe(403)

    await page.goto('/?' + new URLSearchParams({ workspace: organizationId }))
    await expect(toggle).toHaveAccessibleName('切換帳戶，' + organizationName)
    await expect(
      page.getByRole('button', { name: 'Repository 存取設定', exact: true }),
    ).toHaveCount(0)
    await page.goto('/organizations/' + encodeURIComponent(organizationId))
    await page.getByText('設定', { exact: true }).click()
    const settings = page.getByRole('navigation', { name: '組織設定' })
    await expect(settings.getByRole('link', { name: '一般' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await settings.getByRole('button', { name: '組織角色' }).press('Enter')
    await page.getByRole('link', { name: '角色指派' }).click()
    await expect(page.getByRole('heading', { name: '角色指派' })).toBeVisible()
    await expect(page.getByRole('region', { name: '擁有者' })).toBeVisible()
    await expect(settings.getByRole('button', { name: '管理與審核' })).toHaveCount(0)
    await expect(settings.getByRole('link', { name: '匯入／匯出' })).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { name: '角色指派' })).toBeVisible()
    await settings.getByRole('link', { name: '成員權限' }).click()
    await page.getByRole('combobox', { name: '組織基礎權限' }).selectOption('none')
    await page.getByRole('button', { name: '儲存基礎權限' }).click()
    await expect
      .poll(async () => (await (await manage({ action: 'inspect' })).json()).permission)
      .toBe('none')
    expect(await repositories()).toEqual([])
    expect((await issues()).status()).toBe(404)

    await settings.getByRole('link', { name: '儲存庫角色' }).click()
    await expect(page.getByRole('heading', { name: '儲存庫角色' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: '組織基礎權限' })).toHaveCount(0)
    await page
      .getByRole('combobox', { name: '儲存庫', exact: true })
      .selectOption({ label: repoName })
    await page.getByRole('combobox', { name: '組織團隊' }).selectOption({ label: '來源讀者' })
    await page.getByRole('button', { name: '授予團隊 Read' }).click()
    await expect(page.getByRole('button', { name: '撤銷團隊 Read' })).toBeVisible()
    expect(await repositories()).toEqual([])
    const version = (await (await manage({ action: 'inspect' })).json()).version
    expect((await changeMembership({ action: 'grant', expectedVersion: version })).ok()).toBe(true)
    expect(await repositories()).toContainEqual({ id: repositoryId, name: repoName })
    expect(await (await issues()).json()).toMatchObject({
      issues: [{ id: issueId }],
      canManage: false,
    })
    expect(
      (
        await request.patch('/api/' + issuesPath + '/' + issueNumber, {
          headers,
          data: { state: 'closed', state_reason: 'completed', expectedVersion: 1 },
        })
      ).status(),
    ).toBe(403)
    await page.getByLabel('團隊角色').selectOption('triage')
    await page.getByRole('button', { name: '授予團隊 Triage' }).click()
    await expect.poll(async () => (await (await issues()).json()).canManage).toBe(true)
    await page.getByLabel('團隊角色').selectOption('read')
    await page.getByRole('button', { name: '授予團隊 Read' }).click()
    await expect.poll(async () => (await (await issues()).json()).canManage).toBe(false)
    const included = await memberPost('project/manage-issue-items', {
      projectId,
      issueId,
      action: 'add',
    })
    expect(included.ok()).toBe(true)
    const { itemId } = await included.json()
    expect(typeof itemId).toBe('string')
    expect(await items()).toMatchObject([{ issueId }])
    expect(await items({ projectNumber })).toMatchObject([{ issueId }])
    const actionsUrl = '/repositories/' + organizationId + '/' + repositoryId + '/actions'
    const memberContext = await browser.newContext()
    await scopeBrowserContext(memberContext, headers.origin, scope)
    try {
      const memberPage = await memberContext.newPage()
      await loginThroughWorkspace(memberPage, headers.origin, 'Local owner')
      await memberPage.goto(headers.origin + '/' + issuesPath + '/1')
      for (const [revision, title] of ['受限工作', '團隊同步一', '團隊同步二'].entries()) {
        if (revision) {
          const changed = await page.request.patch('/api/' + issuesPath + '/1', {
            headers,
            data: { title, body: '', expectedContentRevision: revision },
          })
          expect(changed.status()).toBe(200)
          await memberPage.getByRole('button', { name: '重新整理', exact: true }).click()
        }
        await expect(
          memberPage.getByRole('heading', { name: '#1 ' + title + ' · 開啟' }),
        ).toBeVisible()
      }
      await memberPage.goto(headers.origin + actionsUrl)
      await expect(memberPage.getByRole('heading', { name: '自動化', exact: true })).toBeVisible()

      expect(
        (
          await manage({ action: 'revoke', repositoryId, teamId, expectedVersion: version })
        ).status(),
      ).toBe(409)
      await page.reload()
      await page
        .getByRole('combobox', { name: '儲存庫', exact: true })
        .selectOption({ label: repoName })
      await page.getByRole('combobox', { name: '組織團隊' }).selectOption({ label: '來源讀者' })
      await page.getByRole('button', { name: '撤銷團隊 Read' }).click()
      await expect(page.getByRole('button', { name: '授予團隊 Read' })).toBeVisible()
      const runs =
        '/api/repositories/' +
        encodeURIComponent(organizationId) +
        '/' +
        repositoryId +
        '/actions/runs'
      expect((await request.get(runs)).status()).toBe(404)
      expect((await request.get(runs + '/' + '0'.repeat(64))).status()).toBe(404)
      await memberPage.reload()
      await expect(memberPage.getByText('找不到可存取的 Repository。')).toBeVisible()
      await expect(memberPage.getByRole('heading', { name: '自動化', exact: true })).toHaveCount(0)
    } finally {
      await memberContext.close()
    }
    expect(await repositories()).toEqual([])
    expect((await issues()).status()).toBe(404)
    expect(await items()).toEqual([])
    expect(await items({ projectNumber })).toEqual([])
    const detached = await memberPost('project/manage-issue-items', {
      projectId,
      itemId,
      action: 'remove',
    })
    expect(detached.ok()).toBe(true)
    expect(await detached.json()).toEqual({ status: 'ok' })
    expect(
      (await memberPost('project/manage-issue-items', { projectId, issueId, action: 'add' })).ok(),
    ).toBe(false)

    expect(await (await page.request.get('/api/' + issuesPath)).json()).toMatchObject({
      issues: [{ id: issueId }],
    })
  },
)
