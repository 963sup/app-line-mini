import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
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
    await page.getByRole('button', { name: '結構化資料' }).click()
    const dialog = page.getByRole('dialog', { name: 'Commit data' })
    await dialog.getByLabel('Data document ID').fill(resourceId)
    if (resourceId === 'guide') {
      if (message === 'Fork change') await expect(dialog.getByLabel('資料格式')).toHaveValue('list')
      else await dialog.getByLabel('資料格式').selectOption('list')
      await dialog.getByLabel('Commit message').fill(message)
      await dialog.getByLabel('Data content').fill('{}')
      await expect(dialog.getByRole('button', { name: 'Commit & push' })).toBeDisabled()
      await expect(dialog.getByRole('alert')).toContainText('JSON')
    }
    await dialog.getByLabel('Data content').fill(content)
    await dialog.getByLabel('Commit message').fill(message)
    await dialog.getByRole('button', { name: 'Commit & push' }).click()
    await expect(dialog).toBeHidden()
    await expect(files.getByText(message, { exact: true }).first()).toBeVisible()
  }
  async function expectContent(content: string) {
    await expect(files.getByText('guide', { exact: true })).toBeVisible()
    await expect(files.getByText('list', { exact: true })).toBeVisible()
    const detail = files.locator('details').filter({ hasText: 'guide' })
    if (!((await detail.getAttribute('open')) !== null)) await detail.locator('summary').click()
    await expect(detail.getByText(content, { exact: true })).toBeVisible()
  }
  await page.goto(url)
  await expect(page).toHaveURL(/\/content\/documents$/)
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
  await page
    .getByRole('navigation', { name: '儲存庫內容' })
    .getByRole('link', { name: '檔案', exact: true })
    .click()
  await expect(page).toHaveURL(/\/content\/files\?branch=draft/)
  await page.reload()
  await expect(branch).toHaveValue('draft')
  await page
    .getByRole('navigation', { name: '儲存庫內容' })
    .getByRole('link', { name: '文件', exact: true })
    .click()
  await expect(page).toHaveURL(/\/content\/documents\?branch=draft/)
  await edit('["Draft document"]', 'Add guide')
  await expectContent('["Draft document"]')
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
  await page.getByText('新增合併請求', { exact: true }).click()
  await page.getByRole('combobox', { name: '來源分支' }).selectOption('draft')
  await page.getByLabel('合併請求標題').fill('Publish guide')
  await page.getByRole('button', { name: '建立合併請求' }).click()
  await page.getByText('#1 Publish guide · 待合併', { exact: true }).click()
  await expect(page.getByRole('combobox', { name: '審查結果' })).toHaveValue('commented')
  await page.getByText('編輯合併請求', { exact: true }).click()
  await page.getByLabel('編輯說明', { exact: true }).fill('Updated proposal')
  await page.getByRole('button', { name: '儲存合併請求' }).click()
  await expect(page.locator('#pull-1 p').filter({ hasText: 'Updated proposal' })).toBeVisible()
  await page.getByLabel('審查意見').fill('Review before comment')
  await page.getByRole('button', { name: '提交審查' }).click()
  await expect(
    page.locator('#pull-1 li').getByText('Review before comment', { exact: true }),
  ).toBeVisible()
  await page.getByLabel('合併請求留言').fill('Comment after review')
  await page.getByRole('button', { name: '新增留言', exact: true }).click()
  await expect(
    page.locator('#pull-1 li').filter({ hasText: /Review before comment|Comment after review/ }),
  ).toContainText(['Comment after review', 'Review before comment'])
  await page.reload()
  await page.getByText('#1 Publish guide · 待合併', { exact: true }).click()
  await expect(
    page.locator('#pull-1 li').filter({ hasText: /Review before comment|Comment after review/ }),
  ).toContainText(['Comment after review', 'Review before comment'])
  await expect(page.getByRole('button', { name: '合併變更' })).toBeEnabled()
  await page.getByRole('button', { name: '合併變更' }).click()
  await expect(page.getByText('#1 Publish guide · 已合併', { exact: true })).toBeVisible()
  await browse()
  await page.reload()
  await expectContent('["Draft document"]')
  const forkName = 'fork-' + crypto.randomUUID()
  await page.getByRole('link', { name: '衍生儲存庫', exact: true }).click()
  await expect(page).toHaveURL(/\/fork/)
  await page.getByLabel('Fork repository name').fill(forkName)
  await page.getByRole('button', { name: '衍生儲存庫', exact: true }).click()
  await page.getByRole('link', { name: 'Open new fork' }).click()
  await expect(page.getByRole('heading', { name: forkName, exact: true })).toBeVisible()
  await expectContent('["Draft document"]')
  await edit('["Fork updated"]', 'Fork change')
  await page.getByRole('link', { name: 'upstream', exact: true }).click()
  await expectContent('["Draft document"]')
  await nav.getByRole('link', { name: '合併請求', exact: true }).click()
  await page.getByText('新增合併請求', { exact: true }).click()
  await page.getByRole('combobox', { name: '來源儲存庫' }).selectOption({ label: forkName })
  await expect(
    page.getByRole('combobox', { name: '來源分支' }).locator('option[value="main"]'),
  ).toHaveCount(1)
  await page.getByLabel('合併請求標題').fill('Accept fork')
  await page.getByRole('button', { name: '建立合併請求' }).click()
  await page.getByText('#2 Accept fork · 待合併', { exact: true }).click()
  await page.getByRole('button', { name: '合併變更' }).click()
  await expect(page.getByText('#2 Accept fork · 已合併', { exact: true })).toBeVisible()
  await browse()
  await page.reload()
  await expectContent('["Fork updated"]')
  await page.goto(url + '/content/versions')
  await expect(page).toHaveURL(/\/content\/documents$/)
  await expectContent('["Fork updated"]')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true)
  await page.getByRole('link', { name: '洞察', exact: true }).click()
  const insights = page.getByRole('navigation', { name: '儲存庫洞察' })
  const pulse = page.getByRole('region', { name: '版本活動摘要' })
  await expect(pulse.getByRole('heading', { name: '主要貢獻者 · 前 15 名' })).toBeVisible()
  await expect(pulse.getByText('期間有活動的合併請求').locator('..')).toHaveText(/合併請求\s*2/)
  await pulse.getByText(/合併請求活動 · 4/).click()
  await expect(pulse.getByRole('link', { name: '#1 Publish guide' }).first()).toHaveAttribute(
    'href',
    /pulls.*pull=1/,
  )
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
  await expect(weekChart.locator('[data-insight-chart] svg').first()).toBeVisible()
  const weekSelector = page.getByLabel('選擇週次')
  await expect(weekSelector).toBeVisible()
  const selectedWeek = await weekSelector.inputValue()
  const cardSettings = page.getByRole('article', { name: '每週提交', exact: true })
  await cardSettings.getByRole('button', { name: '圖表設定' }).click()
  await page.getByRole('switch', { name: '提高對比' }).click()
  await page.getByRole('switch', { name: '顯示資料標籤' }).click()
  await page.keyboard.press('Escape')
  await expect(cardSettings.locator('[data-contrast="true"]')).toBeVisible()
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
  await expect(
    page.locator('.repository-content').getByText('3 筆提交', { exact: true }),
  ).toBeVisible()
  await insights.getByRole('link', { name: '變更頻率', exact: true }).click()
  await expect(page.getByRole('heading', { name: '每週文件變更' })).toBeVisible()
  const frequency = page.getByRole('article', { name: '每週文件變更', exact: true })
  await expect(frequency.locator('[data-insight-chart="bar"] svg').first()).toBeVisible()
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
  const detail = page.getByRole('region', { name: '選取的提交' })
  await detail.getByRole('button').first().click()
  await expect(detail).not.toContainText('Fork change')
  await detail.getByRole('group', { name: '子提交' }).getByRole('button').last().click()
  await expect(detail).toContainText('Fork change')
  await page.getByText('完整提交關係', { exact: true }).click()
  await expect(page.getByText(/← .*Fork change/)).toBeVisible()
  await insights.getByRole('link', { name: '衍生儲存庫清單', exact: true }).click()
  await expect(page.getByRole('link', { name: forkName, exact: true }).last()).toBeVisible()
  await page.getByRole('button', { name: '樹狀檢視' }).click()
  await expect(page.getByRole('heading', { name: '目前儲存庫' })).toBeVisible()
  await page.getByRole('button', { name: '清單檢視' }).click()
  await page.getByRole('combobox', { name: /逐層比較/ }).selectOption({ index: 1 })
  await expect(page.getByText(/最近共同祖先/)).toBeVisible()
  const forkWeek = page.getByRole('combobox', { name: '建立週（UTC）' })
  await forkWeek.selectOption({ index: 1 })
  await expect(page.getByText('沒有符合搜尋的衍生儲存庫。')).toBeVisible()
  await forkWeek.selectOption({ index: 52 })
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
  const actor = actorScope[0]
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
    if (name !== '活動') await insights.getByRole('link', { name, exact: true }).click()
  }
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'Initialize version control' })).toHaveCount(0)
  await page.getByRole('button', { name: '結構化資料' }).click()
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
  await expect(page.getByRole('article', { name: '社群活動比較' })).toBeVisible()
  for (const [title, expected] of [
    ['貢獻活動', /2 次/],
    ['每日討論貢獻者', /1 人/],
    ['新增討論貢獻者', /1 人/],
    ['討論頁瀏覽量', /[1-9][0-9]* 次/],
  ] as const) {
    const chart = page.getByRole('article', { name: title, exact: true })
    await expect(chart.locator('[data-insight-chart] svg').first()).toBeVisible()
    await expect((await openChartTable(page, title)).getByRole('row').last()).toHaveText(expected)
  }
  await expect(
    page.getByRole('table', { name: '貢獻活動' }).getByRole('row').last().locator('td'),
  ).toHaveText(['2 次', '1 次', '1 次'])
  await show('流量')
  await expect(
    page.getByRole('table', { name: '來源分類' }).getByRole('row', { name: /站內導覽/ }),
  ).toBeVisible()
  await expect(page.getByRole('table', { name: '熱門內容' })).toBeVisible()
  await page.getByRole('combobox', { name: /統計日期/ }).selectOption({ index: 1 })
  await expect(
    page
      .getByRole('table', { name: '熱門內容' })
      .getByRole('columnheader', { name: '每日不重複訪客' }),
  ).toBeVisible()
  await page.goto(page.url(), { referer: 'https://github.com/' })
  await expect(
    page.getByRole('table', { name: '來源分類' }).getByRole('row', { name: /GitHub/ }),
  ).toBeVisible()
  for (const name of ['瀏覽量', '每日不重複訪客'])
    await expect(
      page
        .getByRole('article', { name, exact: true })
        .locator('[data-insight-chart="line"] svg')
        .first(),
    ).toBeVisible()
  await page.getByRole('button', { name: '合併比較' }).click()
  const traffic = page.getByRole('article', { name: '瀏覽與訪客趨勢' })
  await expect(traffic.locator('[data-insight-chart="line"] svg').first()).toBeVisible()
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
  const graph = page
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: '工作關係圖與問答' }) })
  await page.goto(url + '/issues/2')
  await graph.locator('summary').click()
  await graph.getByRole('button', { name: '目前被什麼阻擋？' }).click()
  await expect(graph.getByRole('link', { name: '#1 Blocker' })).toBeVisible()
  await graph.getByRole('button', { name: '目前阻擋哪些工作？' }).click()
  await expect(graph.getByRole('status')).toContainText('查無符合')
  await graph.getByRole('button', { name: '目前被什麼阻擋？' }).click()
  await graph.getByRole('link', { name: '#1 Blocker' }).click()
  await expect(page).toHaveURL(/issues\/1$/)
  await show('依賴關係')
  await page.getByRole('button', { name: '依賴健康檢查' }).click()
  await expect(page.getByRole('heading', { name: '尚未解除的阻擋 · 1' })).toBeVisible()
  await page.getByRole('button', { name: '依賴的議題', exact: true }).click()
  await expect(page.getByRole('heading', { name: /依賴此庫的議題/ })).toHaveCount(0)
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
  await page.goto(url + '/issues/2')
  await graph.locator('summary').click()
  await graph.getByRole('button', { name: '目前被什麼阻擋？' }).click()
  await expect(graph.getByRole('status')).toContainText('查無符合')
  await graph.getByRole('button', { name: '全部關係' }).click()
  await expect(graph.getByRole('link', { name: '#1 Blocker' })).toBeVisible()
  await show('依賴關係')
  await page.getByRole('button', { name: '依賴健康檢查' }).click()
  await expect(page.getByRole('heading', { name: '尚未解除的阻擋 · 0' })).toBeVisible()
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
    actor = actorScope[0]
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
  await expect(page.getByRole('checkbox', { name: 'Issue 結案時' })).toHaveCount(0)
  await page.getByRole('link', { name: '快照清冊', exact: true }).click()
  await page.getByRole('checkbox', { name: '每日（UTC 03:00 時段）' }).check()
  await page.getByRole('checkbox', { name: 'Issue 結案時' }).check()
  await page.getByRole('button', { name: '儲存觸發條件' }).click()
  await expect
    .poll(async () => (await get('/actions/workflows/snapshot-inventory')).triggers)
    .toMatchObject({ daily: true, issueClosed: true })
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Issue 結案時' })).toBeChecked()
  await expect(page.getByRole('button', { name: '執行工作流程', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: '執行工作流程', exact: true }).click()
  await expect(page.getByRole('link', { name: / · 成功$/ })).toBeVisible()
  await page.getByRole('link', { name: / · 成功$/ }).click()
  await expect(page.getByText('第 1 次執行 · 成功', { exact: true })).toBeVisible()
  await page.getByText('產出檔案 · inventory.json', { exact: true }).click()
  await expect(page.getByText(/"characters": 5/)).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '下載清冊' }).click()
  expect((await download).suggestedFilename()).toBe('inventory.json')
  await page.getByRole('button', { name: '重新執行' }).click()
  await expect(page.getByText('第 2 次執行 · 成功', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('第 2 次執行 · 成功', { exact: true })).toBeVisible()
  await page.goto(url + '/insights/actions-usage-metrics')
  await expect(page.getByRole('heading', { name: '公開工作流程指標' })).toBeVisible()
  await expect(
    page
      .getByText('Attempts', { exact: true })
      .filter({ hasNot: page.locator('svg') })
      .first(),
  ).toBeVisible()
  await page.goto(url + '/insights/actions-performance-metrics')
  await page.getByRole('combobox', { name: '執行結果' }).selectOption('success')
  await page.getByText(/執行結果 · 2/).click()
  await page.getByRole('link', { name: /snapshot-inventory.*#2/ }).click()
  await expect(page.getByText('第 2 次執行 · 成功', { exact: true })).toBeVisible()
  await page.goto(url + '/settings')
  await page.getByText('主題、屬性與範本', { exact: true }).click()
  await page.getByRole('button', { name: '設為範本', exact: true }).click()
  const copyName = 'from-template-' + crypto.randomUUID()
  await page.getByLabel('新儲存庫名稱', { exact: true }).fill(copyName)
  await page.getByRole('button', { name: '使用此範本', exact: true }).click()
  await page.getByRole('link', { name: '開啟新儲存庫', exact: true }).click()
  await expect(page.getByRole('heading', { name: copyName, exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: copyName, exact: true })).toBeVisible()
})

/** Synthetic history is confined to this isolated emulator repository.
 * The official read operation, chart interactions and locale changes remain under test.
 */
test('Insights 多週提交連動、文件移除負軸與雙語圖表', async ({ page, baseURL, actorScope }) => {
  test.setTimeout(120_000)
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]
  await openScopedPage(page, origin, actor)
  const response = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'chart-fixture-' + crypto.randomUUID() },
  })
  expect(response.ok()).toBe(true)
  const { repository } = await response.json()
  const { adminFirestore } =
    await import('../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts')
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
  const focusChart = page.getByRole('article', { name: '每週提交', exact: true })
  await focusChart.getByText('框選縮放').click()
  await focusChart.getByLabel('起始日期').selectOption(currentWeek)
  await focusChart.getByRole('button', { name: '圖表設定' }).click()
  for (const format of ['CSV', 'SVG', 'PNG']) {
    const pending = page.waitForEvent('download', { timeout: 8000 })
    await page.getByRole('button', { name: format, exact: true }).click()
    const file = await pending
    const bytes = await (await import('node:fs/promises')).readFile(await file.path())
    if (format === 'CSV') {
      expect(bytes.toString()).toContain(currentWeek!)
      expect(bytes.toString()).not.toContain(firstWeek!)
    } else if (format === 'SVG') expect(bytes.toString()).toContain('<svg')
    else expect(bytes.subarray(1, 4).toString()).toBe('PNG')
  }
  await page.keyboard.press('Escape')
  await focusChart.getByRole('button', { name: '重設範圍' }).click()
  await focusChart.getByText('框選縮放').click()
  const cardSettings = page.getByRole('article', { name: '每週提交', exact: true })
  await cardSettings.getByRole('button', { name: '圖表設定' }).click()
  await page.getByRole('switch', { name: '提高對比' }).click()
  await page.getByRole('switch', { name: '顯示資料標籤' }).click()
  await page.keyboard.press('Escape')
  await expect(cardSettings.locator('[data-contrast="true"]')).toBeVisible()
  const weekly = await openChartTable(page, '每週提交')
  const firstTotal = Number(
    await weekly.locator('tr[data-day="' + firstWeek + '"] td').getAttribute('data-value'),
  )
  const lastTotal = Number(
    await weekly.locator('tr[data-day="' + currentWeek + '"] td').getAttribute('data-value'),
  )
  expect(lastTotal).toBe(1)
  expect(firstTotal).toBeGreaterThan(0)
  await week.selectOption(firstWeek)
  const daily = await openChartTable(page, '每日提交活動')
  const sum = () =>
    daily
      .locator('td[data-value]')
      .evaluateAll((cells) =>
        cells.reduce((total, cell) => total + Number(cell.getAttribute('data-value')), 0),
      )
  expect(await sum()).toBe(firstTotal)
  await week.selectOption(currentWeek)
  await expect.poll(sum).toBe(lastTotal)
  // Exclude the full-width background and clipping rectangles from the plotted bars.
  const firstBar = page
    .getByRole('article', { name: '每週提交', exact: true })
    .locator('[data-insight-chart="bar"] svg rect[x]:not([x="0"]):not([height="0"]):not(defs *)')
    .first()
  await firstBar.hover()
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: firstTotal + ' 筆' })
      .first(),
  ).toBeVisible()
  await firstBar.click()
  await expect(week).toHaveValue(firstWeek!)
  await expect.poll(sum).toBe(firstTotal)
  await expect(page).toHaveURL(new RegExp('week=' + firstWeek))
  await page.reload()
  await expect(week).toHaveValue(firstWeek!)
  await expect(page.getByText(/Synthetic add/).first()).toBeVisible()
  await expect(page.getByText(/Synthetic remove/)).toHaveCount(0)
  const dateSelector = page.getByRole('combobox', { name: '日期（UTC）' })
  const commitDay = new Date(add.committedAt).toISOString().slice(0, 10)
  await dateSelector.selectOption(commitDay)
  await expect(page).toHaveURL(new RegExp('day=' + commitDay))
  await page.reload()
  await expect(dateSelector).toHaveValue(commitDay)
  await expect(page.getByText(/Synthetic add/).first()).toBeVisible()
  await page.goto(url + '/insights/contributors?weeks=4')
  await expect(page.getByText(/按變更提交數排名/)).toBeVisible()
  const metric = page.getByRole('combobox', { name: '貢獻指標' })
  await metric.selectOption('textRemoved')
  await expect((await openChartTable(page, '刪除行數')).getByRole('row').last()).toContainText(
    '1 行',
  )
  await metric.selectOption('count')
  await page.getByText('提交明細', { exact: true }).first().click()
  await expect(page.getByText(/Synthetic remove/).first()).toBeVisible()
  const startSlider = page.getByRole('slider', { name: '起始週' })
  const endSlider = page.getByRole('slider', { name: '結束週' })
  await startSlider.press('End')
  await expect(startSlider).toHaveAttribute('aria-valuetext', currentWeek!)
  await expect(page.getByText(/Synthetic add/)).toHaveCount(0)
  await expect(page.getByText(/Synthetic remove/).first()).toBeVisible()
  await endSlider.press('Home')
  await expect(endSlider).toHaveAttribute('aria-valuetext', firstWeek!)
  await expect(page.getByText(/Synthetic remove/)).toHaveCount(0)
  await expect(page.getByText(/Synthetic add/).first()).toBeVisible()
  await page.getByRole('button', { name: '重設範圍' }).click()
  await expect(page.getByText(/Synthetic remove/).first()).toBeVisible()
  await page.goto(url + '/insights/frequency?weeks=4')
  const lines = await openChartTable(page, '每週文字行數變更')
  await expect(
    lines.locator('tr[data-day="' + currentWeek + '"] td[data-series="removed"]'),
  ).toHaveText('1 行')
  const card = page.getByRole('article', { name: '每週文件變更' })
  await expect(card.locator('[data-insight-chart] svg').first()).toBeVisible()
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
  await page.getByRole('menuitem', { name: '介面語言' }).press('ArrowRight')
  const englishOption = page.getByRole('menuitemradio', { name: 'English' })
  await expect(englishOption).toBeVisible()
  await englishOption.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  expect(page.url()).toBe(original)
  const english = page.getByRole('article', { name: 'Weekly document changes' })
  await expect(english.locator('[data-insight-chart] svg').first()).toBeVisible()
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

test('區塊文件保留重複檔案位置、文字順序與固定版次連結', async ({ page, baseURL, actorScope }) => {
  test.slow()
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]
  await openScopedPage(page, origin, actor)
  const response = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'blocks-' + crypto.randomUUID() },
  })
  expect(response.ok()).toBe(true)
  const { repository } = await response.json()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id)
  const title = page.getByRole('heading', { level: 1, name: repository.name })
  const star = page.getByRole('button', { name: /收藏/ })
  const watch = page.getByRole('button', { name: /關注/ })
  const fork = page.getByRole('link', { name: '衍生儲存庫', exact: true })
  const selector = page.getByRole('combobox', { name: 'Branch', exact: true })
  const branches = page.getByRole('link', { name: '1 個分支' })
  const commits = page.getByRole('link', { name: '0 筆提交' })
  const controls = [title, star, watch, fork, selector, branches, commits]
  for (const control of controls) await expect(control).toBeVisible()
  const centers = await Promise.all(
    controls.map((control) =>
      control.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        return rect.y + rect.height / 2
      }),
    ),
  )
  for (const row of [centers.slice(0, 4), centers.slice(4)])
    expect(Math.max(...row) - Math.min(...row)).toBeLessThan(3)
  expect(centers[4]).toBeGreaterThan(centers[0])
  await page
    .getByRole('navigation', { name: '儲存庫內容' })
    .getByRole('link', { name: '檔案', exact: true })
    .click()
  await page.getByRole('button', { name: '新增檔案', exact: true }).click()
  await page.getByLabel('檔案名稱').fill('合成訂單')
  await page
    .getByLabel('上傳檔案')
    .setInputFiles({ name: 'order.txt', mimeType: 'text/plain', buffer: Buffer.from('Order 90') })
  await page.getByRole('button', { name: '建立檔案' }).click()
  await expect(page.getByRole('link', { name: '合成訂單' })).toBeVisible()
  await expect(page.getByRole('button', { name: '新增文件' })).toHaveCount(0)
  await page
    .getByRole('navigation', { name: '儲存庫內容' })
    .getByRole('link', { name: '文件', exact: true })
    .click()
  await expect(page.getByRole('button', { name: '新增檔案' })).toHaveCount(0)
  await page.getByRole('button', { name: '新增文件' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const editor = page.getByRole('region', { name: /^(新增區塊文件|編輯區塊)$/ })
  await expect(editor.getByLabel('文字 1', { exact: true })).toBeFocused()
  await editor.locator('summary').filter({ hasText: '文件 ID' }).click()
  await expect(selector).toBeDisabled()
  await editor.getByLabel('文件 ID').fill('brief')
  const first = editor.getByLabel('文字 1')
  await first.fill('工程範圍')
  await first.press('End')
  await first.press('Enter')
  const issue = await page.request.post(
    '/api/repositories/' + actor.accountId + '/' + repository.id + '/issues',
    { headers: { origin }, data: { title: 'Site task', requestId: crypto.randomUUID() } },
  )
  expect(issue.status()).toBe(201)
  await editor.getByLabel('文字 2').fill('原始項次')
  await editor.getByRole('button', { name: '連結議題' }).nth(1).click()
  await editor.getByLabel('Issue 編號').fill('1')
  await editor.getByLabel('Issue 編號').press('Enter')
  await editor.getByLabel('文字 2').fill('核對項次 90')
  await editor.getByRole('button', { name: '上移' }).nth(1).click()
  for (let i = 0; i < 2; i++) {
    await editor.getByRole('button', { name: '檔案版本' }).click()
    await editor.getByLabel('證據檔案').selectOption({ label: '合成訂單' })
    await editor.getByLabel('證據版本').selectOption({ label: '版本 1' })
  }
  await editor.getByRole('button', { name: 'Issue', exact: true }).click()
  await editor.getByLabel('Issue 編號').fill('90')
  await editor.getByRole('button', { name: '插入', exact: true }).click()
  await editor.getByLabel('變更說明').fill('首次整理')
  await editor.getByRole('button', { name: '儲存', exact: true }).click()
  await expect(editor).toBeHidden()
  const rows = page.locator('li[id^="block.brief."]')
  await expect(rows).toHaveCount(5)
  await expect(rows.first()).toContainText('核對項次 90')
  const itemAnchor = await rows.first().getAttribute('id')
  await rows.first().getByRole('link', { name: 'Issue #1', exact: true }).click()
  await page.getByText('引用來源', { exact: true }).click()
  await page.getByRole('link', { name: /main · brief · 1/ }).click()
  await expect(rows.first()).toHaveId(itemAnchor!)
  await expect(page).toHaveURL(new RegExp('#' + itemAnchor + '$'))
  await rows.first().getByText('核對項次 90').click()
  await expect(editor.getByLabel('文字 1')).toBeFocused()
  await editor.getByLabel('文字 1').fill('放棄這段')
  await editor.getByRole('button', { name: '取消' }).click()
  await expect(rows.first()).toContainText('核對項次 90')
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true)
  const links = rows.getByRole('link', { name: /檔案版本/ })
  await expect(links).toHaveCount(2)
  await expect(links.first()).toContainText('合成訂單')
  const revision = await links.first().getAttribute('href')
  expect(revision).toMatch(/files\/[0-9a-f]{64}#[0-9a-f]{64}$/)
  await expect(links.last()).toHaveAttribute('href', revision!)
  await rows.nth(2).getByText('引用來源 (2)').click()
  await expect(rows.nth(2).getByRole('link', { name: 'brief · 4' })).toHaveAttribute(
    'href',
    new RegExp('#' + (await rows.nth(3).getAttribute('id')) + '$'),
  )
  await expect(rows.last().getByText('Issue #90')).toHaveAttribute('href', /issues\/90$/)
  const hash = await rows.nth(3).getAttribute('id')
  await rows.nth(3).getByRole('link', { name: '區塊連結' }).click()
  await expect(page).toHaveURL(new RegExp('#' + hash + '$'))
  await page.reload()
  await expect(rows.nth(3)).toHaveId(hash!)
  const current = page.url()
  await page.goto(current.replace('/content/documents', '/content/documents'))
  await expect(page).toHaveURL(current)
  await expect(rows.nth(3)).toHaveId(hash!)
  await page.getByRole('button', { name: '編輯', exact: true }).click()
  await editor.getByRole('button', { name: '移除區塊' }).nth(2).click()
  await editor.getByLabel('變更說明').fill('移除重複位置')
  await editor.getByRole('button', { name: '儲存', exact: true }).click()
  await expect(rows).toHaveCount(4)
  await expect(rows.nth(2)).toHaveId(hash!)
  await links.first().click()
  await expect(page.getByRole('link', { name: '下載 order.txt' })).toBeVisible()
  await page.goBack()
  await expect(rows.nth(2)).toHaveId(hash!)
  const foreign = crypto.randomUUID()
  const text = '多段長文🎯'.repeat(800)
  await page.getByRole('button', { name: '新增文件' }).click()
  await expect(editor.getByLabel('文字 1', { exact: true })).toBeFocused()
  await editor.locator('summary').filter({ hasText: '文件 ID' }).click()
  await editor.getByLabel('文件 ID').fill('notes')
  const field = editor.getByLabel('文字 1', { exact: true })
  await field.fill(text)
  await field.press('End')
  await field.press('Enter')
  const second = editor.getByLabel('文字 2', { exact: true })
  await second.fill('test@example.com')
  await expect(editor.getByRole('listbox')).toHaveCount(0)
  await second.fill('@brief')
  await expect(editor.getByRole('option', { name: /brief.*區塊文件/ })).toBeVisible()
  await second.press('Escape')
  await expect(second).toHaveValue('@brief')
  await second.fill('@br')
  await second.press('Enter')
  await expect(editor.getByRole('link', { name: '區塊文件 · brief' })).toBeVisible()
  const third = editor.getByLabel('文字 3', { exact: true })
  await third.fill('@合成訂單')
  await editor.getByRole('option', { name: /合成訂單/ }).click()
  await expect(editor.getByRole('link', { name: /檔案版本/ })).toHaveAttribute('href', revision!)
  await editor.getByRole('button', { name: '移除區塊' }).last().click()
  await editor.getByRole('button', { name: '移除區塊' }).last().click()
  for (const [kind, id] of [
    ['block', hash!.replace('block.brief.', 'brief:')],
    ['CustomType', 'opaque-90'],
    ['discussion', '7'],
    ['pull', '4'],
    ['wiki', 'guide'],
    ['issue', '90'],
    ['block', 'notes:deleted'],
  ]) {
    await editor.getByRole('button', { name: '引用物件' }).click()
    await editor.getByLabel('物件類型').fill(kind)
    await editor.getByLabel('物件 ID', { exact: true }).fill(id)
    if (kind === 'issue') {
      await editor.getByLabel('儲存庫 ID（預設本庫）').fill(foreign)
      await expect(editor.getByRole('button', { name: '插入', exact: true })).toBeDisabled()
      await editor.getByLabel('其他儲存庫的擁有者 ID').fill(actor.accountId)
    }
    await editor.getByRole('button', { name: '插入', exact: true }).click()
  }
  // Keep both handles in view so dragging a long document does not auto-scroll the target.
  const handles = editor.locator('[draggable=true]')
  await handles.nth(2).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await handles.nth(2).dragTo(handles.nth(1), { steps: 10 })
  await expect(editor.locator('ol > li').nth(1)).toContainText('brief · 3')
  await editor.getByLabel('變更說明').fill('引用文件、位置與其他物件')
  await editor.getByRole('button', { name: '儲存', exact: true }).click()
  await expect(editor).toBeHidden()
  await page.reload()
  const notes = page.locator('li[id^="block.notes."]')
  await expect(notes).toHaveCount(9)
  await expect(notes.first()).toContainText(text)
  await expect(notes.nth(1).getByRole('link', { name: /brief · 3/ })).toHaveAttribute(
    'href',
    new RegExp('#' + hash + '$'),
  )
  await expect(notes.nth(2).getByRole('link', { name: '區塊文件 · brief' })).toHaveAttribute(
    'href',
    /#document\.brief$/,
  )
  await expect(notes.nth(3)).toContainText('CustomType · opaque-90')
  await expect(notes.nth(4).getByRole('link', { name: 'Discussion #7' })).toHaveAttribute(
    'href',
    /discussions\/7$/,
  )
  await expect(notes.nth(5).getByRole('link', { name: 'PR #4' })).toBeVisible()
  await expect(notes.nth(6).getByRole('link', { name: 'wiki · guide' })).toHaveAttribute(
    'href',
    /wiki\/guide$/,
  )
  await expect(notes.nth(7).getByRole('link', { name: 'Issue #90' })).toHaveAttribute(
    'href',
    new RegExp('/' + foreign + '/issues/90$'),
  )
  await expect(notes.last()).toContainText('目前分支找不到目標')
  const source = await notes.nth(1).getAttribute('id')
  await rows.nth(2).getByText('引用來源 (1)').click()
  await rows.nth(2).getByRole('link', { name: 'notes · 2' }).click()
  await expect(page).toHaveURL(new RegExp('#' + source + '$'))
  await notes
    .nth(1)
    .getByRole('link', { name: /brief · 3/ })
    .click()
  await expect(page).toHaveURL(new RegExp('#' + hash + '$'))
  await rows.first().getByText('核對項次 90').click()
  await editor.getByRole('button', { name: '解除議題連結 #1' }).click()
  await editor.getByLabel('變更說明').fill('移除引用')
  await editor.getByRole('button', { name: '儲存', exact: true }).click()
  await expect(editor).toBeHidden()
  await page.reload()
  await expect(rows.first()).toHaveId(itemAnchor!)
  await expect(rows.first().getByRole('link', { name: 'Issue #1', exact: true })).toHaveCount(0)
})

test('檔案多選保留版次、限制三份並拒絕偽裝 PDF，不建立提交', async ({
  page,
  baseURL,
  actorScope,
}) => {
  test.slow()
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]
  await openScopedPage(page, origin, actor)
  const response = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'extraction-' + crypto.randomUUID() },
  })
  expect(response.ok()).toBe(true)
  const { repository } = await response.json()
  const path = '/repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id
  await page.goto(path + '/content/slots?branch=main')
  await expect(page).toHaveURL(/files\/?\?branch=main$/)
  const nav = page.getByRole('navigation', { name: '儲存庫內容' })
  await expect(nav.getByRole('link')).toHaveText(['檔案', '文件'])
  await uploadSource(page, 'bad.pdf', Buffer.from('not PDF'))
  await page.getByRole('link', { name: 'bad.pdf' }).click()
  const url = await page.getByRole('link', { name: /下載.*bad.pdf/ }).getAttribute('href')
  const read = await page.request.get(url!)
  expect(read.ok()).toBe(true)
  expect((await read.body()).toString()).toBe('not PDF')
  await page.getByLabel('新版本檔案').setInputFiles({
    name: 'second.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7'),
  })
  await page.getByRole('button', { name: '追加版本' }).click()
  await expect(page.getByRole('link', { name: /下載.*second.pdf/ })).toBeVisible()
  await nav.getByRole('link', { name: '檔案' }).click()
  for (const name of ['a.pdf', 'b.pdf']) await uploadSource(page, name, Buffer.from('%PDF-1.7'))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  const extract = page.getByRole('button', { name: 'AI 提取工項' })
  await expect(extract).toHaveCount(0)
  await page.getByRole('button', { name: '版本歷史', exact: true }).click()
  const choice = (name: RegExp) => page.getByRole('checkbox', { name })
  await choice(/bad.pdf.*2$/).check()
  await choice(/bad.pdf.*1$/).check()
  await choice(/^a.pdf/).check()
  await expect(choice(/^b.pdf/)).toBeDisabled()
  await choice(/^a.pdf/).uncheck()
  await expect(choice(/^b.pdf/)).toBeEnabled()
  await extract.click()
  const error = page.getByRole('alert').filter({ hasText: '僅支援 PDF' })
  await expect(error).toContainText(/bad.pdf.*1/)
  await expect(page.getByRole('link', { name: '0 筆提交' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: '取消選取' }).click()
  await expect(error).toHaveCount(0)
  await expect(extract).toHaveCount(0)
  await choice(/^a.pdf/).check()
  await nav.getByRole('link', { name: '文件' }).click()
  await expect(page).toHaveURL(/documents/)
  await expect(choice(/^a.pdf/)).toHaveCount(0)
  await page.goBack()
  await expect(choice(/^a.pdf/)).not.toBeChecked()
})

async function uploadSource(page: Page, title: string, buffer: Buffer) {
  await page.getByRole('button', { name: '新增檔案', exact: true }).click()
  await page.getByLabel('檔案名稱').fill(title)
  await page
    .getByLabel('上傳檔案')
    .setInputFiles({ name: title, mimeType: 'application/pdf', buffer })
  await page.getByRole('button', { name: '建立檔案' }).click()
  await expect(page.getByRole('link', { name: title, exact: true })).toBeVisible()
}
test('真實 PDF 工項預覽經人工修正後建立一份可追溯文件', async ({ page, baseURL, actorScope }) => {
  test.skip(process.env.LIVE_SLOT_AI !== '1', '須明確啟用真實 PDF 辨識')
  test.setTimeout(180000)
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]
  await openScopedPage(page, origin, actor)
  const response = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'pdf-' + crypto.randomUUID() },
  })
  expect(response.ok()).toBe(true)
  const { repository } = await response.json()
  const path = '/repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id
  await page.goto(path + '/content/files')
  const fixture = await page.context().newPage()
  for (const name of ['Painting', 'Tiling', 'Roofing']) {
    await fixture.setContent(
      '<title>' +
        name +
        '</title><h1>Construction work items</h1><table><tr><th>Item</th><th>Unit</th><th>Quantity</th></tr><tr><td>' +
        name +
        '</td><td>m2</td><td>35</td></tr></table>',
    )
    await uploadSource(page, name + '.pdf', await fixture.pdf())
  }
  await fixture.close()
  for (const name of ['Painting', 'Tiling', 'Roofing'])
    await page.getByRole('checkbox', { name: new RegExp(name) }).check()
  await page.getByRole('button', { name: 'AI 提取工項' }).click()
  const fields = page.getByLabel('工項名稱')
  await expect(fields.first().or(page.getByRole('alert').first()).first()).toBeVisible({
    timeout: 125000,
  })
  await expect(fields).toHaveCount(3)
  await expect(fields.first()).toHaveValue(/Painting/i)
  await expect(fields.nth(1)).toHaveValue(/Tiling/i)
  await expect(fields.nth(2)).toHaveValue(/Roofing/i)
  await expect(page.getByLabel('數量').first()).toHaveValue('35')
  await expect(page.getByRole('link', { name: '0 筆提交' })).toBeVisible()
  await fields.first().fill('外牆油漆')
  await page.getByRole('button', { name: /確認寫入新文件/ }).click()
  await expect(page).toHaveURL(/documents.*#document\.items-/)
  await page.reload()
  await expect(page.getByRole('link', { name: '1 筆提交' })).toBeVisible()
  await expect(page.getByText(/外牆油漆.*35/)).toBeVisible()
  const refs = page.getByRole('link', { name: /檔案版本/ })
  await expect(refs).toHaveCount(3)
  for (const link of await refs.all())
    await expect(link).toHaveAttribute('href', /files\/[a-f0-9]{64}#[a-f0-9]{64}$/)
})

test('文件與文字標籤可篩選，指定工項開立議題後保留來源和分類', async ({
  page,
  baseURL,
  actorScope,
}) => {
  test.slow()
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]
  await openScopedPage(page, origin, actor)
  const response = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'site-' + crypto.randomUUID() },
  })
  expect(response.ok()).toBe(true)
  const { repository } = await response.json()
  const path = '/repositories/' + encodeURIComponent(actor.accountId) + '/' + repository.id
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(path + '/labels')
  for (const name of ['A01', 'ACB']) {
    await page.getByRole('button', { name: '新增標籤' }).click()
    await page.getByLabel('標籤名稱', { exact: true }).fill(name)
    await page.getByRole('button', { name: '儲存標籤' }).click()
    await expect(page.getByText(name, { exact: true })).toBeVisible()
  }
  await page.goto(path + '/content/documents')
  await page.getByRole('button', { name: '新增文件' }).click()
  const editor = page.getByRole('region', { name: '新增區塊文件' })
  const first = editor.getByLabel('文字 1', { exact: true })
  await first.fill('新設 ACB 搬運定位')
  await first.press('End')
  await first.press('Enter')
  await editor.getByLabel('文字 2', { exact: true }).fill('利潤 · 單位 SET · 數量 1')
  const pickers = editor
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: '標籤' }) })
  for (const [index, name] of ['A01', 'ACB'].entries()) {
    const picker = pickers.nth(index)
    await picker.locator('summary').click()
    await picker.getByRole('checkbox', { name }).click()
  }
  await editor.getByRole('button', { name: '儲存', exact: true }).click()
  await expect(editor).toBeHidden()
  await page.reload()
  const filter = page.getByRole('combobox', { name: '標籤', exact: true })
  const rows = page.locator('li[id^="block."]')
  await filter.selectOption({ label: 'A01' })
  await expect(rows).toHaveCount(2)
  await filter.selectOption({ label: 'ACB' })
  await expect(rows).toHaveCount(1)
  await rows.getByRole('button', { name: '建立 Issue' }).click()
  await expect(rows.getByLabel('Issue 標題')).toHaveValue('新設 ACB 搬運定位')
  await expect(rows.getByRole('button', { name: '取得 AI 工序建議' })).toBeVisible()
  const rejected = await page.evaluate(
    async (data) => {
      const rpc = '/src/routes/functions/repository/version-control/suggest-steps.functions.ts'
      const { run } = await import(rpc)
      return run({ data })
    },
    {
      subject: actor.accountId,
      ownerId: actor.accountId,
      repositoryId: repository.id,
      branch: 'main',
      commitId: 'stale',
      documentId: 'note-1',
      blockId: 'x',
    },
  )
  expect(rejected).toEqual({ status: 'stale' })
  await rows.locator('form').getByRole('button', { name: '建立 Issue' }).click()
  await expect(rows.getByRole('link', { name: 'Issue #1' })).toBeVisible()
  await page.reload()
  await rows.first().getByRole('link', { name: 'Issue #1' }).click()
  for (const name of ['A01', 'ACB'])
    await expect(page.getByRole('button', { name: '解除 ' + name })).toBeVisible()
  const overview = page
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: '工作關係圖與問答' }) })
  await overview.locator('summary').click()
  await expect(overview).toContainText('A01')
  await expect(overview).toContainText('note-1')
  await overview.locator('summary').click()
  await expect(overview).not.toContainText('note-1')
  await page.getByText('引用來源', { exact: true }).click()
  await expect(page.getByText(/main · note-1 · .* @/)).toBeVisible()
  await page.getByRole('link', { name: 'main · note-1 · 1' }).click()
  await expect(rows.first()).toContainText('新設 ACB 搬運定位')
  const repeat = page
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: '依標籤批次建立文件草稿' }) })
  await repeat.locator('summary').first().click()
  await repeat.getByRole('checkbox', { name: '新設 ACB 搬運定位' }).click()
  await repeat.locator('summary').filter({ hasText: '標籤', hasNotText: '批次' }).click()
  for (const name of ['A01', 'ACB'])
    await repeat.getByRole('checkbox', { name, exact: true }).click()
  await repeat.getByRole('button', { name: '預覽草稿 · 2 × 1 = 2' }).click()
  await expect(editor.getByLabel('文字 2', { exact: true })).toHaveValue('新設 ACB 搬運定位')
  await editor.getByRole('button', { name: '儲存', exact: true }).click()
  await expect(editor).toBeHidden()
  await page.reload()
  const copies = page.locator('li[id^="block.note-2."]')
  await expect(copies).toHaveCount(2)
  await expect(copies.getByRole('link', { name: 'Issue #1' })).toHaveCount(0)
  await filter.selectOption({ label: 'A01' })
  await expect(copies).toHaveCount(1)
  await filter.selectOption({ value: '' })
  const batch = page
    .locator('li[id="document.note-2"] details')
    .filter({ has: page.locator('summary', { hasText: '批次開立議題' }) })
  await batch.locator('summary').click()
  await expect(batch.getByRole('button', { name: '確認開立 (0)' })).toBeDisabled()
  await batch.getByRole('checkbox', { name: '全選列出的副本 (2)' }).click()
  await expect(batch.getByRole('checkbox', { name: /A01/ })).toBeChecked()
  // Drop the second request before delivery. All persisted issues still use the real backend.
  const endpoint = origin + '/api' + path + '/issues'
  const original = page.waitForRequest((r) => r.url() === endpoint && r.method() === 'POST')
  let sent = 0
  await page.route(endpoint, (route) => {
    if (route.request().method() === 'POST' && ++sent === 2) return route.abort()
    return route.continue()
  })
  await batch.getByRole('button', { name: '確認開立 (2)' }).click()
  await expect(batch.getByRole('alert')).toBeVisible()
  await expect(batch.getByRole('status')).toContainText('已確認 1 / 2')
  await expect(copies.getByRole('link', { name: /Issue #/ })).toHaveCount(1)
  const replay = await page.request.post(endpoint, {
    headers: { origin },
    data: (await original).postDataJSON(),
  })
  expect(await replay.json()).toMatchObject({ status: 'ok', issue: { number: 2 } })
  await batch.getByRole('button', { name: '確認開立 (1)' }).click()
  await expect(batch.getByRole('status')).toContainText('已確認 1 / 1')
  await expect(copies.getByRole('link', { name: /Issue #/ })).toHaveCount(2)
  await page.reload()
  await expect(batch).toHaveCount(0)
  const headers = { origin }
  const projectResponse = await page.request.post('/api/project/create-project', {
    headers,
    data: { title: 'Matrix ' + crypto.randomUUID(), requestId: crypto.randomUUID() },
  })
  expect(projectResponse.ok()).toBe(true)
  const { project } = await projectResponse.json()
  const list = await page.request.get(
    '/api' + path + '/issues?' + new URLSearchParams({ expectedSubject: actor.accountId }),
  )
  expect(list.ok()).toBe(true)
  const { issues } = await list.json()
  expect(issues).toHaveLength(3)
  const [originalIssue, copy, other] = [1, 2, 3].map((number) =>
    issues.find((issue: { number: number }) => issue.number === number),
  )
  const createdStep = await page.request.post(endpoint, {
    headers,
    data: { title: '組合螺絲', requestId: crypto.randomUUID(), sourceBlock: other.sourceBlock },
  })
  const { issue: step } = await createdStep.json()
  const completed = await page.request.patch(endpoint + '/' + step.number, {
    headers,
    data: { state: 'closed', state_reason: 'completed', expectedVersion: step.version },
  })
  expect(await completed.json()).toMatchObject({ status: 'ok' })
  await page.reload()
  const targetCopy = copies.filter({ has: page.getByRole('link', { name: 'Issue #2' }) })
  await targetCopy.getByRole('button', { name: '建立 Issue' }).click()
  await targetCopy.getByRole('button', { name: '參考其他地點已完成的工序' }).click()
  await expect(targetCopy.getByRole('link', { name: 'Issue #4' })).toBeVisible()
  await targetCopy.getByRole('button', { name: '組合螺絲' }).click()
  await expect(targetCopy.getByLabel('Issue 標題')).toHaveValue('組合螺絲')
  const current = await page.request.get(
    endpoint + '?' + new URLSearchParams({ expectedSubject: actor.accountId }),
  )
  expect((await current.json()).issues).toHaveLength(4)
  for (const dest of [copy, other]) {
    const linked = await page.evaluate(
      async (data) => {
        const rpc = '/src/routes/functions/repository/issue/manage-issue-relations.functions.ts'
        const { run } = await import(rpc)
        return run({ data })
      },
      {
        subject: actor.accountId,
        repositoryId: repository.id,
        sourceId: originalIssue.id,
        targetRepositoryId: repository.id,
        targetNumber: String(dest.number),
        kind: 'blocks',
        action: 'link',
      },
    )
    expect(linked).toMatchObject({ status: 'ok' })
  }
  for (const issue of issues) {
    const added = await page.request.post('/api/project/manage-issue-items', {
      headers,
      data: { action: 'add', projectId: project.id, issueId: issue.id },
    })
    expect(await added.json()).toMatchObject({ status: 'ok' })
  }
  await page.goto('/projects/' + encodeURIComponent(actor.accountId) + '/' + project.number)
  await page.getByText('新增視圖', { exact: true }).click()
  await page.getByLabel('視圖名稱').fill('地點進度')
  await page.getByLabel('視圖版型').selectOption('matrix')
  await page.getByRole('button', { name: '建立矩陣視圖' }).click()
  const matrix = page.getByRole('region', { name: '地點進度', exact: true })
  await expect(matrix.getByText('0 / 2 · 0%')).toBeVisible()
  await page.reload()
  await expect(matrix.getByText('未對齊 (1)')).toBeVisible()
  await expect(matrix.getByRole('rowheader')).toHaveCount(2)
  await expect(matrix.getByRole('columnheader')).toHaveCount(2)
  const question = matrix
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: '哪些地點還有未完成的議題？' }) })
  await question.locator('summary').click()
  await question.getByLabel('選取工項').selectOption({ index: 1 })
  await expect(question.getByRole('link')).toHaveCount(2)
  await expect(question).toContainText('A01')
  const explorer = matrix
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: '關係探索與跨地點問答' }) })
  await explorer.locator('summary').first().click()
  await explorer.getByLabel('從文件位置、檔案版次或里程碑查找').selectOption({ index: 1 })
  await expect(explorer.getByRole('link')).toHaveCount(1)
  await explorer.getByRole('button', { name: 'A01 定位被什麼阻擋？' }).click()
  await expect(explorer.getByRole('link')).toHaveCount(2)
  await expect(explorer).toContainText('A01')
  await expect(explorer).toContainText('阻擋 ↓')
  await explorer.getByRole('button', { name: '哪些地點還沒完成搬運定位？' }).click()
  await expect(explorer.getByRole('link')).toHaveCount(2)
  await explorer.locator('summary').first().click()
  const row = matrix.getByRole('row').filter({ hasText: 'A01' })
  await row.locator('summary').click()
  await row.getByRole('link', { name: '新設 ACB 搬運定位' }).click()
  await expect(page.getByRole('complementary', { name: '項目詳情' })).toBeVisible()
  await page.goBack()
  await expect(matrix).toBeVisible()
})
