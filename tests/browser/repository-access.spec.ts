import { loginThroughWorkspace, loginWithLine } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { mockOwnerToken } from '../../mocks/config/mock-values.ts'

test('None、團隊 Read 與撤權一致套用於 Repository、Issue 與 Project', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const headers = { origin: new URL(baseURL!).origin }
  const ownerPost = (path: string, data: object) =>
    page.request.post('/api/' + path, { headers, data })
  const memberPost = (path: string, data: object) => request.post('/api/' + path, { headers, data })
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  const toggle = page.getByRole('button', { name: /^切換帳戶，/ })
  await expect(toggle).toBeVisible()
  const member = await loginWithLine(request, headers.origin, mockOwnerToken)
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
  expect((await manageTeam({ action: 'create', name: '來源讀者', expectedVersion: 2 })).ok()).toBe(
    true,
  )
  const repository = await ownerPost('repository/', { ownerId: organizationId, name: repoName })
  expect(repository.ok()).toBe(true)
  const repositoryId = (await repository.json()).repository.id
  const issue = await ownerPost('repository/manage-issue', {
    repositoryId,
    action: 'create',
    requestId: crypto.randomUUID(),
    title: '受限工作',
  })
  expect(issue.ok()).toBe(true)
  const issueId = (await issue.json()).issue.id
  const project = await memberPost('project/create-project', {
    title: 'Team access check',
    requestId: crypto.randomUUID(),
  })
  expect(project.ok()).toBe(true)
  const projectId = (await project.json()).project.id

  const repositories = async () =>
    (
      await (
        await request.get('/api/repository/?' + new URLSearchParams({ ownerId: organizationId }))
      ).json()
    ).repositories
  const issues = () => memberPost('repository/list-issues', { repositoryId })
  const items = async () => {
    const { projects } = await (await memberPost('project/list-my-projects', {})).json()
    return projects.find((entry: { id: string }) => entry.id === projectId)?.items
  }
  expect(await repositories()).toContainEqual({ id: repositoryId, name: repoName })
  expect(
    (await memberPost('repository/manage-access', { organizationId, action: 'inspect' })).status(),
  ).toBe(403)

  await page.goto('/?' + new URLSearchParams({ workspace: organizationId }))
  await expect(toggle).toHaveAccessibleName('切換帳戶，' + organizationName)
  await expect(page.getByRole('button', { name: 'Repository 存取設定', exact: true })).toHaveCount(0)
  await page.goto('/organizations/' + encodeURIComponent(organizationId))
  await page.getByText('Settings', { exact: true }).click()
  await page.getByRole('button', { name: 'Repository 存取設定', exact: true }).click()
  await page.getByRole('combobox', { name: '組織基礎權限' }).selectOption('none')
  await page.getByRole('button', { name: '儲存基礎權限' }).click()
  await expect
    .poll(async () => (await (await manage({ action: 'inspect' })).json()).permission)
    .toBe('none')
  expect(await repositories()).toEqual([])
  expect((await issues()).status()).toBe(404)

  await page
    .getByRole('combobox', { name: 'Repository', exact: true })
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
      await memberPost('repository/manage-issue', {
        repositoryId,
        action: 'close',
        id: issueId,
        expectedVersion: 1,
        reason: 'completed',
      })
    ).status(),
  ).toBe(403)
  const included = await memberPost('project/manage-issue-items', {
    projectId,
    issueId,
    action: 'add',
  })
  expect(included.ok()).toBe(true)
  const { itemId } = await included.json()
  expect(typeof itemId).toBe('string')
  expect(await items()).toMatchObject([{ issueId }])
  const actionsUrl = '/repositories/' + organizationId + '/' + repositoryId + '/actions'
  const memberContext = await browser.newContext()
  try {
    const memberPage = await memberContext.newPage()
    await loginThroughWorkspace(memberPage, headers.origin, 'Local owner')
    await memberPage.goto(headers.origin + actionsUrl)
    await expect(memberPage.getByRole('heading', { name: 'Actions', exact: true })).toBeVisible()

    expect(
      (await manage({ action: 'revoke', repositoryId, teamId, expectedVersion: version })).status(),
    ).toBe(409)
    await page.getByRole('button', { name: 'Repository 存取設定', exact: true }).click()
    await page.getByRole('button', { name: 'Repository 存取設定', exact: true }).click()
    await page.getByRole('button', { name: '撤銷團隊 Read' }).click()
    await expect(page.getByRole('button', { name: '授予團隊 Read' })).toBeVisible()
    await memberPage.reload()
    await expect(memberPage.getByText('找不到可存取的 Repository。')).toBeVisible()
    await expect(memberPage.getByRole('heading', { name: 'Actions', exact: true })).toHaveCount(0)
  } finally {
    await memberContext.close()
  }
  expect(await repositories()).toEqual([])
  expect((await issues()).status()).toBe(404)
  expect(await items()).toEqual([])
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

  expect(await (await ownerPost('repository/list-issues', { repositoryId })).json()).toMatchObject({
    issues: [{ id: issueId }],
  })
})
