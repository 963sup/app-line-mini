import { expect, type Page } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

async function openChartTable(page: Page, title: string) {
  const card = page.getByRole('article', { name: title, exact: true })
  await card.getByText('檢視資料表', { exact: true }).click()
  const table = card.getByRole('table', { name: title, exact: true })
  await expect(table).toBeVisible()
  return table
}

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
  const nav = page.getByRole('navigation', { name: '儲存庫', exact: true })
  const branch = page.getByRole('combobox', { name: 'Branch', exact: true })
  const files = page.getByRole('article', { name: 'Data files' })
  async function browse() {
    await page.getByRole('link', { name: '瀏覽資料', exact: true }).click()
    await expect(files).toBeVisible()
    await expect(files).toHaveClass(/resource-list/)
    await expect(files.locator('ul.resource-list')).toHaveCount(0)
  }
  async function edit(content: string, message: string, resourceId = 'guide') {
    await page.getByRole('button', { name: 'Add data' }).click()
    const dialog = page.getByRole('dialog', { name: 'Commit data' })
    await dialog.getByLabel('Data document ID').fill(resourceId)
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
  await expect(nav.getByRole('link', { name: '內容', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(nav.getByRole('link', { name: '合併請求', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '衍生儲存庫', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Initialize version control' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: '1 個分支', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '0 筆提交', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: '1 個分支', exact: true })).toBeVisible()
  await expect(branch).toHaveValue('main')
  await expect(page.getByRole('link', { name: '0 筆提交', exact: true })).toBeVisible()
  await edit('Base document', 'First commit', 'base')
  await expect(page.getByRole('link', { name: '1 筆提交', exact: true })).toBeVisible()
  await page.getByRole('link', { name: '1 個分支' }).click()
  await expect(page).toHaveURL(/\/content\/branches/)
  await page.getByLabel('New branch').fill('draft')
  await page.getByRole('button', { name: 'Create branch' }).click()
  await expect(branch.locator('option[value="draft"]')).toHaveCount(1)
  await branch.selectOption('draft')
  await expect(page).toHaveURL(/branch=draft/)
  await browse()
  await edit('Draft document', 'Add guide')
  await expectContent('Draft document')
  await page.getByRole('link', { name: '2 筆提交' }).click()
  await expect(page).toHaveURL(/\/content\/commits.*branch=draft/)
  await expect(page.getByRole('button', { name: /Add guide/ })).toBeVisible()
  await page.reload()
  await expect(branch).toHaveValue('draft')
  await expect(page.getByRole('button', { name: /Add guide/ })).toBeVisible()
  await branch.selectOption('main')
  await browse()
  await expect(files.getByText('base', { exact: true })).toBeVisible()
  await expect(files.getByText('guide', { exact: true })).toHaveCount(0)
  await nav.getByRole('link', { name: '合併請求', exact: true }).click()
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
  await page.getByRole('link', { name: '衍生儲存庫', exact: true }).click()
  await expect(page).toHaveURL(/\/fork/)
  await page.getByLabel('Fork repository name').fill(forkName)
  await page.getByRole('button', { name: '衍生儲存庫', exact: true }).click()
  await page.getByRole('link', { name: 'Open new fork' }).click()
  await expect(page.getByRole('heading', { name: forkName, exact: true })).toBeVisible()
  await expectContent('Draft document')
  await edit('Fork updated', 'Fork change')
  await page.getByRole('link', { name: 'upstream', exact: true }).click()
  await expectContent('Draft document')
  await nav.getByRole('link', { name: '合併請求', exact: true }).click()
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
  await page.getByRole('link', { name: '洞察', exact: true }).click()
  const insights = page.getByRole('navigation', { name: '儲存庫洞察' })
  const pulse = page.getByRole('region', { name: '版本活動摘要' })
  await expect(
    pulse.locator('dl').getByText('已合併請求', { exact: true }).locator('..'),
  ).toHaveText(/已合併請求\s*2/)
  await expect(pulse.locator('dl').getByText('提交', { exact: true }).locator('..')).toHaveText(
    /提交\s*2/,
  )
  await insights.getByRole('link', { name: '提交', exact: true }).click()
  await expect(page.getByRole('heading', { name: '每週提交' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '每日提交活動' })).toBeVisible()
  const weekChart = page.getByRole('article', { name: '每週提交', exact: true })
  await expect(weekChart.locator('[data-insight-chart] svg.recharts-surface').first()).toBeVisible()
  const weekSelector = page.getByLabel('選擇週次')
  await expect(weekSelector).toBeVisible()
  const selectedWeek = await weekSelector.inputValue()
  const weekly = await openChartTable(page, '每週提交')
  const daily = await openChartTable(page, '每日提交活動')
  const weeklyValue = Number(
    await weekly.locator('tr[data-day="' + selectedWeek + '"] td').getAttribute('data-value'),
  )
  const dailyTotal = await daily
    .locator('td[data-value]')
    .evaluateAll((cells) =>
      cells.reduce((sum, cell) => sum + Number(cell.getAttribute('data-value')), 0),
    )
  expect(dailyTotal).toBe(weeklyValue)
  await page.getByRole('link', { name: '4 週', exact: true }).click()
  await expect(page).toHaveURL(/weeks=4/)
  await page.reload()
  await expect(page.getByRole('link', { name: '4 週', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByText('3 筆提交', { exact: true })).toBeVisible()
  await insights.getByRole('link', { name: '變更頻率', exact: true }).click()
  await expect(page.getByRole('heading', { name: '每週文件變更' })).toBeVisible()
  const frequency = page.getByRole('article', { name: '每週文件變更', exact: true })
  await expect(
    frequency.locator('[data-insight-chart="bar"] svg.recharts-surface').first(),
  ).toBeVisible()
  const frequencyTable = await openChartTable(page, '每週文件變更')
  await expect(
    frequencyTable.getByRole('columnheader', { name: '移除', exact: true }),
  ).toBeVisible()
  await frequency.getByRole('button', { name: '新增', exact: true }).click()
  await expect(frequency.getByRole('button', { name: '新增', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await insights.getByRole('link', { name: '關係網路', exact: true }).click()
  await expect(page.getByRole('heading', { name: '提交譜系' })).toBeVisible()
  const dag = page.getByRole('img', { name: '提交關係圖' })
  await expect(dag).toBeVisible()
  await expect(dag.locator('circle')).toHaveCount(3)
  await expect(dag.locator('path[data-parent]')).toHaveCount(2)
  const width = Number(await dag.getAttribute('width'))
  await page.getByRole('slider', { name: /關係圖縮放/ }).press('End')
  expect(Number(await dag.getAttribute('width'))).toBeGreaterThan(width)
  await page
    .getByRole('button', { name: /^選取提交 / })
    .last()
    .click()
  await expect(page.getByRole('region', { name: '選取的提交' })).toContainText('Fork change')
  await page.getByText('完整提交關係', { exact: true }).click()
  await expect(page.getByText(/← .*Fork change/)).toBeVisible()
  await insights.getByRole('link', { name: '衍生儲存庫清單', exact: true }).click()
  await expect(page.getByRole('link', { name: forkName, exact: true }).last()).toBeVisible()
  await page.getByLabel('搜尋衍生儲存庫').fill('no-match')
  await expect(page.getByText('沒有符合搜尋的衍生儲存庫。')).toBeVisible()
  await page.getByLabel('搜尋衍生儲存庫').clear()
  await expect(page.getByRole('link', { name: forkName, exact: true }).last()).toBeVisible()
  await insights.getByRole('link', { name: '貢獻者', exact: true }).click()
  await expect(page.getByRole('heading', { name: '提交貢獻者' })).toBeVisible()
  await expect(page.getByText(/· 3 筆提交/)).toBeVisible()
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
  const nav = page.getByRole('navigation', { name: '儲存庫', exact: true })
  const insights = page.getByRole('navigation', { name: '儲存庫洞察' })
  const show = async (name: string) => {
    await nav.getByRole('link', { name: '洞察', exact: true }).click()
    if (name !== '活動概況') await insights.getByRole('link', { name, exact: true }).click()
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
  await show('社群規範')
  await expect(page.getByRole('listitem').filter({ hasText: 'README' })).toHaveText(
    /README\s*已存在/,
  )
  await nav.getByRole('link', { name: '討論', exact: true }).click()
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
  await show('社群')
  for (const [title, expected] of [
    ['貢獻活動', /2 次/],
    ['每日討論貢獻者', /1 人/],
    ['新增討論貢獻者', /1 人/],
    ['討論頁瀏覽量', /[1-9][0-9]* 次/],
  ] as const) {
    const chart = page.getByRole('article', { name: title, exact: true })
    await expect(chart.locator('[data-insight-chart] svg.recharts-surface').first()).toBeVisible()
    await expect((await openChartTable(page, title)).getByRole('row').last()).toHaveText(expected)
  }
  await show('流量')
  const traffic = page.getByRole('article', { name: '瀏覽與訪客趨勢' })
  const trafficTable = await openChartTable(page, '瀏覽與訪客趨勢')
  await expect(trafficTable.getByRole('row').last()).toHaveText(/[1-9][0-9]* 次.*1 人/)
  await expect(trafficTable.getByRole('row').nth(1).locator('td').first()).toHaveText('—')
  await expect(trafficTable.getByRole('row').nth(1).locator('td').first()).not.toHaveAttribute(
    'data-value',
    /.+/,
  )
  const visitors = traffic.getByRole('button', { name: '每日不重複訪客' })
  await visitors.click()
  await expect(visitors).toHaveAttribute('aria-pressed', 'false')
  await expect(trafficTable.getByRole('row').last()).toHaveText(/1 人/)
  await visitors.click()
  await expect(visitors).toHaveAttribute('aria-pressed', 'true')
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
  await show('依賴關係')
  await expect(page.getByRole('heading', { name: '依賴的議題 · 1', exact: true })).toBeVisible()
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
  await show('自動化使用量')
  await expect(page.getByRole('heading', { name: '內部工作流程使用量' })).toBeVisible()
  await expect((await openChartTable(page, '每日已記錄執行數')).getByRole('row').last()).toHaveText(
    /1 次/,
  )
  await show('自動化效能')
  await expect(page.getByRole('heading', { name: '內部工作流程效能' })).toBeVisible()
  await expect(page.getByText('已測量執行數', { exact: true }).locator('..')).toHaveText(
    /已測量執行數\s*1/,
  )
  await expect((await openChartTable(page, '每日收據延遲')).getByRole('row').last()).toHaveText(
    /\d+ ms/,
  )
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
  const unborn = await page.request.get(api + '/branches/main')
  expect(unborn.ok()).toBe(true)
  const { branch: initialBranch } = await unborn.json()
  expect(initialBranch.name).toBe('main')
  expect(initialBranch.headCommitId).toBeNull()
  const branches = await page.request.get(api + '/branches')
  expect(branches.ok()).toBe(true)
  expect((await branches.json()).branches).toEqual([initialBranch])
  const emptyCommits = await page.request.get(api + '/commits')
  expect(emptyCommits.ok()).toBe(true)
  expect((await emptyCommits.json()).commits).toEqual([])
  const first = await write({
    action: 'push',
    branch: 'main',
    expectedHeadCommitId: null,
    resourceId: 'sample',
    message: 'initial content',
    content: 'start',
  })
  const initial = await page.request.get(api + '/branches/main')
  expect(initial.ok()).toBe(true)
  const { branch: root } = await initial.json()
  expect(root).toEqual({ ...initialBranch, headCommitId: first.commitId })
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
  await page.getByRole('link', { name: '自動化', exact: true }).click()
  await page.getByRole('checkbox', { name: '每日（UTC 03:00 時段）' }).check()
  await page.getByRole('checkbox', { name: 'Issue 結案時' }).check()
  await page.getByRole('button', { name: '儲存觸發條件' }).click()
  await expect
    .poll(async () => (await get('/actions/workflows/snapshot-inventory')).triggers)
    .toMatchObject({ daily: true, issueClosed: true })
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Issue 結案時' })).toBeChecked()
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

/** Synthetic history is confined to this isolated emulator repository.
 * The official read operation, chart interactions and locale changes remain under test.
 */
test('Insights 多週提交連動、文件移除負軸與雙語圖表', async ({ page, baseURL, actorScope }) => {
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]!
  await openScopedPage(page, origin, actor)
  const response = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'chart-fixture-' + crypto.randomUUID() },
  })
  expect(response.ok()).toBe(true)
  const { repository } = await response.json()
  const { adminFirestore } =
    await import('../../src/infrastructure/integrations/firebase/admin/firestore/firestore.server.ts')
  const { createCommit } = await import('../../src/contexts/repository/domain/commits/commit.ts')
  const db = adminFirestore()
  const initialized = await page.request.post(
    '/api/repositories/' +
      encodeURIComponent(actor.accountId) +
      '/' +
      repository.id +
      '/version-control',
    {
      headers: { origin },
      data: { action: 'initialize', subject: actor.accountId, requestId: crypto.randomUUID() },
    },
  )
  expect(initialized.ok()).toBe(true)
  const ref = db.collection('repositoryVersionControls').doc(repository.id)
  const state = (await ref.get()).data()!
  const root = { ...state.commits[0], committedAt: Date.now() - 14 * 86_400_000 }
  const add = createCommit(
    {
      ...root,
      id: crypto.randomUUID(),
      committedAt: root.committedAt + 1,
      message: 'Synthetic add',
      snapshot: [
        {
          kind: 'data',
          resourceId: 'fixture',
          sourceRepositoryId: repository.id,
          revisionId: 'fixture-rev',
          content: 'data',
        },
      ],
    },
    root,
  )!
  const remove = createCommit(
    {
      ...root,
      id: crypto.randomUUID(),
      committedAt: Date.now(),
      message: 'Synthetic remove',
      snapshot: [],
    },
    add,
  )!
  const { creationOnly: _creationOnly, ...rest } = state
  await ref.set({
    ...rest,
    commits: [root, add, remove],
    branches: state.branches.map((branch: { name: string }) => ({
      ...branch,
      headCommitId: remove.id,
    })),
  })
  const url = '/repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(url + '/insights/commits?weeks=4')
  const week = page.getByLabel('選擇週次')
  await expect(week.locator('option')).toHaveCount(3)
  const firstWeek = await week.locator('option').first().getAttribute('value')
  const currentWeek = await week.locator('option').last().getAttribute('value')
  expect(firstWeek).not.toBe(currentWeek)
  const weekly = await openChartTable(page, '每週提交')
  const firstTotal = Number(
    await weekly.locator('tr[data-day="' + firstWeek + '"] td').getAttribute('data-value'),
  )
  const lastTotal = Number(
    await weekly.locator('tr[data-day="' + currentWeek + '"] td').getAttribute('data-value'),
  )
  expect(lastTotal).toBe(1)
  expect(firstTotal).toBeGreaterThan(0)
  await week.selectOption(firstWeek!)
  const daily = await openChartTable(page, '每日提交活動')
  const sum = () =>
    daily
      .locator('td[data-value]')
      .evaluateAll((cells) =>
        cells.reduce((total, cell) => total + Number(cell.getAttribute('data-value')), 0),
      )
  expect(await sum()).toBe(firstTotal)
  await week.selectOption(currentWeek!)
  await expect.poll(sum).toBe(lastTotal)
  const firstBar = page
    .getByRole('article', { name: '每週提交', exact: true })
    .locator('.recharts-bar-rectangle')
    .first()
  await firstBar.click()
  await expect(week).toHaveValue(firstWeek!)
  await expect.poll(sum).toBe(firstTotal)
  await page.goto(url + '/insights/frequency?weeks=4')
  const card = page.getByRole('article', { name: '每週文件變更' })
  await expect(card.locator('[data-insight-chart] svg.recharts-surface').first()).toBeVisible()
  const changes = await openChartTable(page, '每週文件變更')
  await expect(
    changes.locator('tr[data-day="' + currentWeek + '"] td[data-series="removed"]'),
  ).toHaveAttribute('data-value', '1')
  await expect(
    changes.locator('tr[data-day="' + currentWeek + '"] td[data-series="removed"]'),
  ).toHaveText('1 份')
  // Confirm the chart actually plots a removal below zero, rather than a positive stack.
  const chart = card.locator('[data-insight-chart]')
  await expect(chart.getByText('-1', { exact: true }).first()).toBeVisible()
  const original = page.url()
  await page.getByRole('button', { name: '帳戶選單' }).click()
  await page.getByRole('menuitem', { name: '介面語言' }).hover()
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  expect(page.url()).toBe(original)
  const english = page.getByRole('article', { name: 'Weekly document changes' })
  await expect(english.locator('[data-insight-chart] svg.recharts-surface').first()).toBeVisible()
  await expect(english.getByRole('button', { name: 'Removed' })).toBeVisible()
  await english.getByText('View data table', { exact: true }).click()
  await expect(
    english
      .getByRole('table')
      .locator('tr[data-day="' + currentWeek + '"] td[data-series="removed"]'),
  ).toHaveText('1 document')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true)
})
