import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { accountMenu, api, callOperation, login, repositoryOwnerName } from './e2e-actors.fixture'

// Route generation and the lazy browser modules must agree, not merely retain a route ID.
test('existing deep links render their source pages after interface module renames', async ({
  page,
}) => {
  const ownerId = await login(page, 'Local owner')
  await page.goto('about:blank')
  const name = 'navigation-' + randomUUID().slice(0, 8)
  await repositoryOwnerName(ownerId)
  const repository = await api(page, '/api/user/repos', {
    name,
    requestId: randomUUID(),
  })
  expect(repository.code).toBe(201)
  const project = await callOperation(page, 'createProject', {
    subject: ownerId,
    title: name,
    requestId: randomUUID(),
  })
  expect(project).toMatchObject({ status: 'ok', project: { title: name } })

  const repoPath = '/repositories/' + ownerId + '/' + repository.body.repository.id
  const projectPath = '/projects/' + ownerId + '/' + project.project.number

  async function open(path: string, heading: RegExp) {
    const response = await page.goto(path)
    expect(response?.ok()).toBe(true)
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe(path)
  }

  await test.step('personal tools retain their direct paths', async () => {
    await open('/geolocation', /^(Location|定位)$/)
    await expect(
      page.getByRole('button', { name: /^(Get current location|取得目前位置)$/ }),
    ).toBeVisible()
    await open('/templates', /^(Procedure template|工序模板)$/)
  })
  await test.step('the retired editor is no longer a registered screen', async () => {
    await page.goto('/rich-menu')
    await expect(page.getByRole('heading', { name: /^(Page not found|找不到頁面)$/ })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: /^(Rich Menu editor|Rich Menu 編輯器)$/ }),
    ).toHaveCount(0)
  })
  await test.step('project insights resolves and renders under the original project number', async () => {
    await open(projectPath + '/insights', /^(Insights|洞察)$/)
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  })
  await test.step('repository features retain their original nested routes', async () => {
    await open(repoPath + '/projects', /^(Projects|專案)$/)
    // Hidden or duplicate links only surface once the responsive shell and router are composed.
    const navigation = page.getByRole('navigation', { name: /^(Repository|儲存庫)$/ })
    const trigger = navigation.locator('summary')
    await expect(trigger).toBeVisible()
    const anchor = await trigger.boundingBox()
    await trigger.click()
    await expect(trigger.locator('..')).toHaveAttribute('open', '')
    expect(await trigger.boundingBox()).toEqual(anchor)
    await navigation.getByRole('link', { name: /^(Discussions|討論)$/ }).click()
    await expect(page.getByRole('heading', { name: /^(Discussions|討論)$/ })).toBeVisible()
    await expect(navigation.locator('details')).not.toHaveAttribute('open')
    await page.setViewportSize({ width: 1366, height: 850 })
    await expect(navigation.locator('summary')).toBeHidden()
    await expect(navigation.getByRole('link', { name: /^(Discussions|討論)$/ })).toBeVisible()
    await page.setViewportSize({ width: 390, height: 844 })
    await open(repoPath + '/views', /^(Views|視圖)$/)
    await open(repoPath + '/pulse', /^(Pulse|活動)$/)
    await open(repoPath + '/content/documents', /^(Documents|文件)$/)
    const actions = page.getByRole('button', { name: /^(Document actions|文件操作)$/ })
    for (const width of [1366, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await expect(actions).toBeVisible()
      await expect(
        page.getByRole('button', { name: /^(New document|新增文件|Structured data|結構化資料)$/ }),
      ).toHaveCount(0)
      await actions.click()
      await page.getByRole('menuitem', { name: /^(Structured data|結構化資料)$/ }).click()
      const dialog = page.getByRole('dialog', { name: /^(Structured data|結構化資料)$/ })
      await expect(dialog.getByLabel('Data document ID')).toBeEditable()
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await actions.click()
      await page.getByRole('menuitem', { name: /^(New document|新增文件)$/ }).click()
      const editor = page.getByPlaceholder(/Start writing|開始撰寫/)
      await editor.fill('Field note ' + width)
      await page.getByRole('button', { name: /^(Save|儲存)$/ }).click()
      await expect(page.getByText('Field note ' + width, { exact: true })).toBeVisible()
      await page
        .getByRole('button', { name: /^(Edit|編輯)$/ })
        .last()
        .click()
      await expect(editor).toBeEditable()
      await page.getByRole('button', { name: /^(Cancel|取消)$/ }).click()
    }
    await open(repoPath + '/content/files', /^(Files|檔案)$/)
    await open(repoPath + '/labels', /^(Labels|標籤)$/)
    await open(repoPath + '/milestones', /^(Milestones|里程碑)$/)
    await open(repoPath + '/actions/activity', /^(Activity|打卡紀錄)$/)
    await expect(
      page.getByRole('heading', { name: /^(My activity records|我的活動紀錄)$/ }),
    ).toBeVisible()
  })
  await test.step('moved ConfirmedWork widget renders through its existing routes', async () => {
    await open('/calendar', /^(Calendar|月曆)$/)
    await expect(
      page.getByRole('button', { name: /^(Agenda for the next 90 days|未來 90 天議程)$/ }),
    ).toBeVisible()
    await open('/reminders', /^(Reminders|提醒)$/)
    await expect(
      page.getByRole('heading', { name: /^(Source deadline reminders|來源期限提醒)$/ }),
    ).toBeVisible()
  })
})

test('team navigation uses the committed public address and rejects an unresolved slug', async ({
  page,
}) => {
  await login(page, 'Local owner')
  await page.goto('about:blank')
  const accountId = 'organization:' + randomUUID()
  const teamId = randomUUID()
  const suffix = randomUUID().slice(0, 8)
  const initialLogin = 'navigation-' + suffix
  const username = 'renamed-' + suffix
  const slug = 'crew-' + suffix
  const name = 'Navigation Crew ' + suffix
  expect(
    await callOperation(page, 'owners', {
      action: 'create',
      accountId,
      name: 'Navigation ' + suffix,
    }),
  ).toMatchObject({ status: 'ok', version: 1 })
  expect(
    await callOperation(page, 'teams', {
      action: 'create',
      accountId,
      teamId: accountId + '/' + teamId,
      name,
      expectedVersion: 1,
    }),
  ).toMatchObject({ status: 'ok', version: 2 })

  const ownerPath = '/organizations/' + accountId
  const teamPath = ownerPath + '/teams/' + teamId
  const workspace = '?workspace=' + encodeURIComponent(accountId)
  const initialSlug = 'navigation-crew-' + suffix
  const initialPath = '/orgs/' + username + '/teams/' + initialSlug
  const committedPath = '/orgs/' + username + '/teams/' + slug
  const committedLink = page.getByRole('link', { name: committedPath, exact: true })
  const teamLink = page.getByRole('link', { name, exact: true })

  await test.step('verify the creation login and rename it', async () => {
    await page.goto(ownerPath + workspace + '&section=settings')
    await page.getByText(/^(Username settings|公開 ID 設定)$/).click()
    const loginInput = page.getByRole('textbox', { name: /^(Username|公開 ID)$/ })
    await expect(loginInput).toHaveValue(initialLogin)
    await expect(page.getByRole('button', { name: /^(Save username|儲存公開 ID)$/ })).toBeDisabled()
    await loginInput.fill(username)
    await page.getByRole('button', { name: /^(Save username|儲存公開 ID)$/ }).click()
    const link = page.getByRole('link', { name: '/' + username, exact: true })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', '/' + username)
  })

  await test.step('retain the committed generated address until a new slug is saved', async () => {
    await page.goto(ownerPath + workspace + '&section=teams')
    await expect(teamLink).toHaveAttribute('href', initialPath)
    await page.goto(teamPath + '/settings' + workspace)
    await page.getByText(/^(Custom URL|自訂網址)$/).click()
    const initialLink = page.getByRole('link', { name: initialPath, exact: true })
    const slugInput = page.getByRole('textbox', { name: /^(URL slug|網址代稱)$/ })
    await expect(initialLink).toHaveAttribute('href', initialPath)
    await expect(slugInput).toHaveValue(initialSlug)
    await slugInput.fill(slug)
    await expect(initialLink).toHaveAttribute('href', initialPath)
    await expect(committedLink).toHaveCount(0)
    await page.getByRole('button', { name: /^(Save URL|儲存網址)$/ }).click()
    await expect(committedLink).toBeVisible()
    await expect(committedLink).toHaveAttribute('href', committedPath)
  })

  await test.step('resolve the committed team address without changing the visible public path', async () => {
    await page.goto(ownerPath + workspace + '&section=teams')
    await expect(teamLink).toHaveAttribute('href', committedPath)
    await teamLink.click()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe(committedPath)
    await page.reload()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe(committedPath)
  })

  await test.step('an unresolved valid slug renders the not-found view', async () => {
    await page.goto('/orgs/' + username + '/teams/missing-' + suffix)
    await expect(
      page.getByRole('alert').getByRole('heading', { name: /^(Page not found|找不到頁面)$/ }),
    ).toBeVisible()
  })
})

test('organization issue links retain workspace and PDF selection stays local until extraction', async ({
  page,
}) => {
  test.setTimeout(180000)
  const subject = await login(page, 'Local owner')
  await repositoryOwnerName(subject)
  const ownerId = 'organization:' + randomUUID()
  const org = 'org-' + randomUUID().slice(0, 8)
  expect(
    (await callOperation(page, 'owners', { action: 'create', accountId: ownerId, name: org }))
      .status,
  ).toBe('ok')
  expect(await repositoryOwnerName(subject, ownerId)).toBe(org)
  const name = 'r01'
  const repo = await api(page, '/api/orgs/' + org + '/repos', { name, requestId: randomUUID() })
  expect(repo.code).toBe(201)
  expect(
    (
      await api(page, '/api/repos/' + org + '/' + name + '/issues', {
        title: 'Inspect switchboard',
        requestId: randomUUID(),
      })
    ).code,
  ).toBe(201)
  const enterpriseId = 'enterprise:' + randomUUID()
  expect(
    await callOperation(page, 'owners', {
      action: 'create',
      accountId: enterpriseId,
      organizationId: ownerId,
      name: 'Enterprise ' + org,
    }),
  ).toMatchObject({ status: 'ok' })
  await page.goto('/profile?workspace=' + encodeURIComponent(enterpriseId))
  await expect(page).toHaveURL(/enterprises\//)
  await page.goto('/browse/repositories?workspace=' + encodeURIComponent(enterpriseId))
  await expect(
    page.locator('.resource-list').getByText(name, { exact: true }).first(),
  ).toBeVisible()
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/' + org + '/' + name + '/issues/1')
    await expect(page.locator('.issue-conversation')).toContainText('Local owner')
    await page.getByRole('button', { name: accountMenu }).click()
    const profile = page.getByRole('menuitem', { name: /^(Organization profile|組織檔案)$/ })
    await expect(page.getByRole('menu').first()).toContainText(org)
    await expect(profile).toHaveAttribute('href', /organizations/)
    await profile.click()
    await expect(page).toHaveURL(/organizations/)
    await page.goto('/repositories/' + ownerId + '/' + repo.body.repository.id + '/content/files')
    const input = page.getByLabel(/Local PDF|本機 PDF/)
    await input.setInputFiles({
      name: 'bad.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('xx'),
    })
    await expect(page.getByRole('alert').filter({ hasText: /3 MiB/ })).toBeVisible()
    await input.setInputFiles({
      name: 'test.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4'),
    })
    await expect(page.getByText('test.pdf', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
  }
})

test('enterprise team is a scoped page with organization grants and no hierarchy', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const subject = await login(page, 'Local owner')
  const organizationId = 'organization:' + randomUUID()
  const accountId = 'enterprise:' + randomUUID()
  const teamId = accountId + '/' + randomUUID()
  const name = 'Field-' + randomUUID().slice(0, 8)
  const org = 'site-' + randomUUID().slice(0, 8)
  expect(
    await callOperation(page, 'owners', { action: 'create', accountId: organizationId, name: org }),
  ).toMatchObject({ status: 'ok' })
  expect(
    await callOperation(page, 'owners', {
      action: 'create',
      accountId,
      organizationId,
      name: 'Ent' + name,
    }),
  ).toMatchObject({ status: 'ok' })
  expect(
    await callOperation(page, 'teams', {
      action: 'create',
      accountId,
      teamId,
      name,
      expectedVersion: 1,
    }),
  ).toMatchObject({ status: 'ok' })
  const loginName = await repositoryOwnerName(subject, organizationId)
  const repo = await api(page, '/api/orgs/' + loginName + '/repos', {
    name: org,
    requestId: randomUUID(),
  })
  expect(repo.code).toBe(201)
  await page.goto('/enterprises/' + accountId + '?section=teams')
  const link = page.getByRole('link', { name, exact: true })
  await link.click()
  const title = page.getByRole('heading', { name, exact: true })
  await expect(title).toBeVisible()
  const tabs = page.locator('nav.resource-tabs')
  await expect(tabs.getByRole('link', { name: /Child teams|子團隊/i })).toHaveCount(0)
  await tabs.getByRole('link', { name: /^(Organizations|組織)$/ }).click()
  await page.getByRole('button', { name: /^(Assign team|指派團隊)$/ }).click()
  await expect(page.getByRole('button', { name: /^(Unassign|解除指派)$/ })).toBeVisible()
  await tabs.getByRole('link', { name: /^(Repositories|儲存庫)$/ }).click()
  const selection = page
    .locator('select')
    .filter({ has: page.locator('option[value="' + repo.body.repository.id + '"]') })
  await expect(selection).toBeVisible({ timeout: 10000 })
  await selection.selectOption(repo.body.repository.id)
  await page.getByRole('button', { name: /^(Grant team|授予團隊) Read$/ }).click()
  await expect(page.getByRole('button', { name: /^(Revoke team|撤銷團隊) Read$/ })).toBeEnabled()
  await expect(page.getByRole('link', { name: org, exact: true }).last()).toBeVisible()
  await page.getByRole('button', { name: /^(Revoke team|撤銷團隊) Read$/ }).click()
  await expect(page.getByRole('button', { name: /^(Grant team|授予團隊) Read$/ })).toBeEnabled()
  await expect(page.getByRole('link', { name: org, exact: true })).toHaveCount(0)
  await page.reload()
  await expect(title).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: /^(Unassign|解除指派)$/ })).toBeVisible()
  await page.setViewportSize({ width: 1366, height: 850 })
  await tabs.getByRole('link', { name: /^(Settings|設定)$/ }).click()
  await expect(page.locator('input[name=name]')).toHaveValue(name)
  await expect(page.locator('select[name=parent]')).toHaveCount(0)
  await expect(page.getByRole('link', { name: /^(Integrations|整合)$/ }).first()).toBeVisible()
})
