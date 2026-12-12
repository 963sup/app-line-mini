import { expect } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

test('版本化資料經正式頁面建立分支、提交、合併與跨庫 Fork，重載後內容及歷史不變', async ({
  page,
  baseURL,
  actorScope,
}) => {
  test.setTimeout(120_000)
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]
  await openScopedPage(page, origin, actor)
  const created = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'versions-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const url = '/repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id
  const nav = page.getByRole('navigation', { name: 'Repository', exact: true })
  const branch = page.getByRole('combobox', { name: 'Branch', exact: true })
  const files = page.getByRole('article', { name: 'Data files' })
  async function browse() {
    await page.getByRole('link', { name: 'Browse data', exact: true }).click()
    await expect(files).toBeVisible()
    await expect(files).toHaveClass(/resource-list/)
    await expect(files.locator('ul.resource-list')).toHaveCount(0)
  }
  async function edit(content: string, message: string) {
    await page.getByRole('button', { name: 'Add data' }).click()
    const dialog = page.getByRole('dialog', { name: 'Commit data' })
    await dialog.getByLabel('Data document ID').fill('guide')
    await dialog.getByLabel('Data content').fill(content)
    await dialog.getByLabel('Commit message').fill(message)
    await dialog.getByRole('button', { name: 'Commit & push' }).click()
    await expect(dialog).toBeHidden()
    await expect(files.getByText(message, { exact: true }).first()).toBeVisible()
  }
  async function expectContent(content: string) {
    await expect(files.getByText('guide', { exact: true })).toBeVisible()
    const detail = files.locator('details').filter({ hasText: 'guide' })
    if (!((await detail.getAttribute('open')) !== null)) await detail.locator('summary').click()
    await expect(detail.getByText(content, { exact: true })).toBeVisible()
  }
  await page.goto(url)
  await expect(page).toHaveURL(/\/content\/files$/)
  await expect(nav.getByRole('link', { name: 'Content', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(nav.getByRole('link', { name: 'Pull requests', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Fork', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Initialize version control' })).toHaveCount(0)
  await page.getByRole('link', { name: '1 branches' }).click()
  await expect(page).toHaveURL(/\/content\/branches/)
  await page.getByLabel('New branch').fill('draft')
  await page.getByRole('button', { name: 'Create branch' }).click()
  await expect(branch.locator('option[value="draft"]')).toHaveCount(1)
  await branch.selectOption('draft')
  await expect(page).toHaveURL(/branch=draft/)
  await browse()
  await edit('Draft document', 'Add guide')
  await expectContent('Draft document')
  await page.getByRole('link', { name: '2 commits' }).click()
  await expect(page).toHaveURL(/\/content\/commits.*branch=draft/)
  await expect(page.getByRole('button', { name: /Add guide/ })).toBeVisible()
  await page.reload()
  await expect(branch).toHaveValue('draft')
  await expect(page.getByRole('button', { name: /Add guide/ })).toBeVisible()
  await branch.selectOption('main')
  await browse()
  await expect(page.getByText('此版本沒有資料文件。')).toBeVisible()
  await nav.getByRole('link', { name: 'Pull requests', exact: true }).click()
  await expect(page).toHaveURL(/\/pulls$/)
  await page.getByRole('combobox', { name: 'Head branch' }).selectOption('draft')
  await page.getByLabel('Pull request title').fill('Publish guide')
  await page.getByRole('button', { name: 'Create pull request' }).click()
  await page.getByText('#1 Publish guide · open', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Merge pull request' })).toBeEnabled()
  await page.getByRole('button', { name: 'Merge pull request' }).click()
  await expect(page.getByText('#1 Publish guide · merged', { exact: true })).toBeVisible()
  await browse()
  await page.reload()
  await expectContent('Draft document')
  const forkName = 'fork-' + crypto.randomUUID()
  await page.getByRole('link', { name: 'Fork', exact: true }).click()
  await expect(page).toHaveURL(/\/fork/)
  await page.getByLabel('Fork repository name').fill(forkName)
  await page.getByRole('button', { name: 'Fork', exact: true }).click()
  await page.getByRole('link', { name: 'Open new fork' }).click()
  await expect(page.getByRole('heading', { name: forkName, exact: true })).toBeVisible()
  await expectContent('Draft document')
  await edit('Fork updated', 'Fork change')
  await page.getByRole('link', { name: 'upstream', exact: true }).click()
  await expectContent('Draft document')
  await nav.getByRole('link', { name: 'Pull requests', exact: true }).click()
  await page.getByRole('combobox', { name: 'Head repository' }).selectOption({ label: forkName })
  await expect(
    page.getByRole('combobox', { name: 'Head branch' }).locator('option[value="main"]'),
  ).toHaveCount(1)
  await page.getByLabel('Pull request title').fill('Accept fork')
  await page.getByRole('button', { name: 'Create pull request' }).click()
  await page.getByText('#2 Accept fork · open', { exact: true }).click()
  await page.getByRole('button', { name: 'Merge pull request' }).click()
  await expect(page.getByText('#2 Accept fork · merged', { exact: true })).toBeVisible()
  await browse()
  await page.reload()
  await expectContent('Fork updated')
  await page.goto(url + '/content/versions')
  await expect(page).toHaveURL(/\/content\/files$/)
  await expectContent('Fork updated')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true)
  await page.getByRole('link', { name: 'Insights', exact: true }).click()
  const insights = page.getByRole('navigation', { name: 'Repository Insights' })
  const pulse = page.getByRole('region', { name: '版本活動摘要' })
  await expect(pulse.getByText('Merged pull requests', { exact: true }).locator('..')).toHaveText(
    /Merged pull requests\s*2/,
  )
  await expect(pulse.getByText('Commits', { exact: true }).locator('..')).toHaveText(/Commits\s*2/)
  await insights.getByRole('link', { name: 'Commits', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Weekly commits' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Daily commit activity' })).toBeVisible()
  await page.getByRole('link', { name: '4 週', exact: true }).click()
  await expect(page).toHaveURL(/weeks=4/)
  await page.reload()
  await expect(page.getByRole('link', { name: '4 週', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByText('3 commits', { exact: true })).toBeVisible()
  await insights.getByRole('link', { name: 'Frequency', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Weekly document changes' })).toBeVisible()
  await insights.getByRole('link', { name: 'Network', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Commit ancestry' })).toBeVisible()
  const dag = page.getByRole('img', { name: 'Commit DAG' })
  await expect(dag).toBeVisible()
  await expect(dag.locator('circle')).toHaveCount(3)
  await expect(dag.locator('path[data-parent]')).toHaveCount(2)
  await page.getByText('完整提交關係', { exact: true }).click()
  await expect(page.getByText(/← .*Fork change/)).toBeVisible()
  await insights.getByRole('link', { name: 'Forks', exact: true }).click()
  await expect(page.getByRole('link', { name: forkName, exact: true }).last()).toBeVisible()
  await insights.getByRole('link', { name: 'Contributors', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Commit contributors' })).toBeVisible()
  await expect(page.getByText(/· 3 commits/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('真實資料來源接通規範、社群、流量、依賴與 Actions 洞察', async ({
  page,
  baseURL,
  actorScope,
}) => {
  test.setTimeout(120_000)
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]!
  await openScopedPage(page, origin, actor)
  const created = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'insights-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const url = '/repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id
  const nav = page.getByRole('navigation', { name: 'Repository', exact: true })
  const insights = page.getByRole('navigation', { name: 'Repository Insights' })
  const show = async (name: string) => {
    await nav.getByRole('link', { name: 'Insights', exact: true }).click()
    if (name !== 'Pulse') await insights.getByRole('link', { name, exact: true }).click()
  }
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'Initialize version control' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Add data' }).click()
  const dialog = page.getByRole('dialog', { name: 'Commit data' })
  await dialog.getByLabel('Data document ID').fill('README.md')
  await dialog.getByLabel('Data content').fill('Repository guidance')
  await dialog.getByLabel('Commit message').fill('Add README')
  await dialog.getByRole('button', { name: 'Commit & push' }).click()
  await expect(dialog).toBeHidden()
  await show('Community standards')
  await expect(page.getByRole('listitem').filter({ hasText: 'README' })).toHaveText(
    /README\s*已存在/,
  )
  await nav.getByRole('link', { name: 'Discussions', exact: true }).click()
  await page.getByText('New category', { exact: true }).click()
  await page.getByLabel('分類名稱').fill('General')
  await page.getByLabel('討論形式').selectOption('open')
  await page.getByRole('button', { name: '建立分類' }).click()
  await page
    .getByRole('navigation', { name: '討論分類' })
    .getByRole('button', { name: 'General' })
    .click()
  await page.getByText('New discussion', { exact: true }).click()
  await page.getByLabel('討論標題').fill('Community topic')
  await page.getByLabel('討論內容').fill('A recorded discussion')
  await page.getByRole('button', { name: '發起討論' }).click()
  await page.getByRole('link', { name: '#1 Community topic' }).click()
  await page.getByLabel('留言內容').fill('Recorded comment')
  await page.getByRole('button', { name: '新增留言' }).click()
  await expect(page.getByText('Recorded comment', { exact: true })).toBeVisible()
  await show('Community')
  await expect(
    page
      .getByRole('list', { name: 'Contribution activity', exact: true })
      .getByRole('listitem')
      .last(),
  ).toHaveText(/2 次/)
  await expect(
    page
      .getByRole('list', { name: 'Discussions daily contributors', exact: true })
      .getByRole('listitem')
      .last(),
  ).toHaveText(/1 人/)
  await expect(
    page
      .getByRole('list', { name: 'Discussions new contributors', exact: true })
      .getByRole('listitem')
      .last(),
  ).toHaveText(/1 人/)
  await expect(
    page
      .getByRole('list', { name: 'Discussions page views', exact: true })
      .getByRole('listitem')
      .last(),
  ).toHaveText(/[1-9][0-9]* 次/)
  await show('Traffic')
  await expect(
    page.getByRole('list', { name: 'Views', exact: true }).getByRole('listitem').last(),
  ).toHaveText(/[1-9][0-9]* 次/)
  await expect(
    page
      .getByRole('list', { name: 'Unique daily visitors', exact: true })
      .getByRole('listitem')
      .last(),
  ).toHaveText(/1 人/)
  const issuePath = '/api' + url + '/issues'
  const first = await page.request.post(issuePath, {
    headers: { origin },
    data: { title: 'Blocker', requestId: crypto.randomUUID() },
  })
  const second = await page.request.post(issuePath, {
    headers: { origin },
    data: { title: 'Dependent', requestId: crypto.randomUUID() },
  })
  expect(first.status()).toBe(201)
  expect(second.status()).toBe(201)
  const source = (await first.json()).issue
  const result = await page.evaluate(
    async ({ subject, repositoryId, sourceId }) => {
      const path = '/src/routes/functions/repository/issue/manage-issue-relations.functions.ts'
      const { run } = await import(path)
      return run({
        data: {
          subject,
          repositoryId,
          sourceId,
          kind: 'blocks',
          action: 'link',
          targetRepositoryId: repositoryId,
          targetNumber: '2',
        },
      })
    },
    { subject: actor.accountId, repositoryId: repository.id, sourceId: source.id },
  )
  expect(result).toEqual({ status: 'ok' })
  await show('Dependency')
  await expect(page.getByRole('heading', { name: 'Dependencies · 1', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '#1 Blocker', exact: true }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: '#2 Dependent', exact: true }).first()).toBeVisible()
  expect(
    (
      await page.request.patch(issuePath + '/1', {
        headers: { origin },
        data: { state: 'closed', state_reason: 'completed', expectedVersion: 1 },
      })
    ).ok(),
  ).toBe(true)
  await show('Actions usage metrics')
  await expect(page.getByRole('heading', { name: 'Internal workflow usage' })).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Recorded runs by trigger date' }).getByRole('listitem').last(),
  ).toHaveText(/1 次/)
  await show('Actions performance metrics')
  await expect(page.getByRole('heading', { name: 'Internal workflow performance' })).toBeVisible()
  await expect(page.getByText('Measured runs', { exact: true }).locator('..')).toHaveText(
    /Measured runs\s*1/,
  )
  await expect(
    page.getByRole('list', { name: 'Daily receipt latency' }).getByRole('listitem').last(),
  ).toHaveText(/\d+ ms/)
})

test('版本資源 REST 與 Actions 真實執行共用來源', async ({ page, baseURL, actorScope }) => {
  test.setTimeout(120_000)
  const origin = new URL(baseURL!).origin,
    actor = actorScope[0]!
  await openScopedPage(page, origin, actor)
  const created = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'governance-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const url = '/repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id,
    api = '/api' + url
  const write = async (data: object) => {
    const response = await page.request.post(api + '/version-control', {
      headers: { origin },
      data: { ...data, subject: actor.accountId, requestId: crypto.randomUUID() },
    })
    expect(response.ok()).toBe(true)
    return response.json()
  }
  const initial = await page.request.get(api + '/branches/main')
  expect(initial.ok()).toBe(true)
  const { branch: root } = await initial.json()
  const pushed = await write({
    action: 'push',
    branch: 'main',
    expectedHeadCommitId: root.headCommitId,
    resourceId: 'sample',
    message: 'first',
    content: 'hello',
  })
  const head = pushed.commitId
  await write({
    action: 'create-branch',
    name: 'next',
    sourceBranch: 'main',
    expectedHeadCommitId: head,
  })
  await write({ action: 'set-default-branch', branch: 'next', expectedHeadCommitId: head })
  await write({
    action: 'rename-branch',
    branch: 'next',
    name: 'ready',
    expectedHeadCommitId: head,
  })
  await write({ action: 'create-tag', name: 'v1', commitId: head })
  await write({ action: 'set-topics', topics: ['business'], expectedVersion: 0 })
  await write({
    action: 'set-properties',
    properties: [{ name: 'stage', value: 'ready' }],
    expectedVersion: 1,
  })
  const get = async (path: string) => {
    const response = await page.request.get(api + path)
    expect(response.ok()).toBe(true)
    return response.json()
  }
  expect((await get('/branches/ready')).branch.headCommitId).toBe(head)
  expect((await get('/branches')).branches.map((x: { name: string }) => x.name)).toContain('ready')
  expect((await get('/commits/v1')).commit.id).toBe(head)
  expect((await get('/commits')).commits).toHaveLength(2)
  expect((await get('/tags')).tags[0].name).toBe('v1')
  expect((await get('/compare/' + root.headCommitId + '...v1')).changes).toHaveLength(1)
  expect((await get('/contents/sample?ref=v1')).entry.content).toBe('hello')
  expect((await get('/topics')).topics).toEqual(['business'])
  expect((await get('/properties/values')).properties).toEqual([{ name: 'stage', value: 'ready' }])
  expect((await get('/forks')).forks).toEqual([])
  expect((await get('/pulls')).pulls).toEqual([])
  expect((await page.request.get(api + '/pulls/1')).status()).toBe(404)
  expect(
    (
      await page.request.get('/api/repositories/another-owner/' + repository.id + '/branches')
    ).status(),
  ).toBe(404)
  const mismatched = await page.request.post(api + '/version-control', {
    headers: { origin },
    data: {
      action: 'initialize',
      subject: actor.accountId,
      ownerId: 'another-owner',
      requestId: crypto.randomUUID(),
    },
  })
  expect(mismatched.status()).toBe(400)
  await page.goto(url + '/content/branches')
  await expect(page.getByRole('combobox', { name: 'Branch', exact: true })).toHaveValue('ready')
  await page.getByRole('link', { name: 'Actions', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Run workflow', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Run workflow', exact: true }).click()
  await expect(page.getByRole('link', { name: / · success$/ })).toBeVisible()
  await page.getByRole('link', { name: / · success$/ }).click()
  await expect(page.getByText('Attempt 1 · success', { exact: true })).toBeVisible()
  await page.getByText('Artifact: inventory.json', { exact: true }).click()
  await expect(page.getByText(/"characters": 5/)).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download artifact' }).click()
  expect((await download).suggestedFilename()).toBe('inventory.json')
  await page.getByRole('button', { name: 'Re-run workflow' }).click()
  await expect(page.getByText('Attempt 2 · success', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Attempt 2 · success', { exact: true })).toBeVisible()
})
