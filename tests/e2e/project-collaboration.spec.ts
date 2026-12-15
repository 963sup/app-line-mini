import { expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import { loginWithLine, openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

async function createProject(request: APIRequestContext, origin: string, title: string) {
  const response = await request.post('/api/project/create-project', {
    headers: { origin },
    data: { title, requestId: crypto.randomUUID() },
  })
  expect(response.ok()).toBe(true)
  const { project } = await response.json()
  expect(project.number).toEqual(expect.any(Number))
  expect(project.id).toEqual(expect.any(String))
  return project as { number: number; id: string }
}

// Use a separate API session for setup. The page must still authenticate as the same owner.
async function prepareProject(
  request: APIRequestContext,
  baseURL: string,
  token: string,
  title: string,
) {
  const origin = new URL(baseURL).origin
  const owner = await loginWithLine(request, origin, token)
  const { number, id } = await createProject(request, origin, title)
  return { owner, id, url: origin + '/projects/' + encodeURIComponent(owner) + '/' + number }
}

test(
  '個人側欄顯示專案名稱，草稿欄位可編輯，還原後可轉為 Issue',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    // This lifecycle covers multiple full page loads; each step keeps its normal assertion deadline.
    test.slow()
    const title = '發布計畫-' + crypto.randomUUID()
    await openScopedPage(page, baseURL!, actorScope[0])
    const projects = page.getByRole('group', { name: '專案', exact: true })
    await expect(projects.getByRole('button', { name: '建立專案' })).toBeVisible()
    const { number } = await createProject(page.request, new URL(page.url()).origin, title)
    const [summary] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname.startsWith('/_serverFn/') &&
          response.request().postData()?.includes('"summaryOnly"') === true,
      ),
      page.reload(),
    ])
    expect(summary.ok()).toBe(true)
    const projectLink = projects.getByRole('link', { name: title, exact: true })
    await expect(projectLink).toBeVisible()
    await expect(projects).not.toContainText('#' + number)
    await projectLink.click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    const defaultTable = page.getByRole('region', { name: '所有項目', exact: true })
    await expect(defaultTable.getByRole('table')).toBeVisible()
    await expect(defaultTable.getByRole('columnheader', { name: '項目' })).toBeVisible()
    await expect(defaultTable.getByRole('columnheader', { name: 'Status' })).toBeVisible()
    await expect(defaultTable.getByLabel('草稿標題')).toBeVisible()
    await expect(page.getByRole('navigation', { name: '專案', exact: true })).toContainText(
      '新增視圖',
    )
    await page.getByLabel('草稿標題').fill('獨立規劃')
    await page.getByRole('button', { name: '建立草稿' }).click()
    const detail = page.getByRole('complementary', { name: '項目詳情' })
    await expect(detail.getByRole('heading', { name: '獨立規劃' })).toBeVisible()
    await detail.getByRole('button', { name: '更新草稿' }).click()
    await detail.getByLabel('草稿內容').fill('Project draft description')
    await detail.getByRole('button', { name: '儲存草稿' }).click()
    await expect(detail.getByText('Project draft description', { exact: true })).toBeVisible()

    await expect(defaultTable.getByRole('row', { name: /獨立規劃/ })).toBeVisible()
    await defaultTable.getByRole('button', { name: '新增欄位' }).click()
    await page.getByLabel('欄位名稱').fill('Priority')
    await page.getByLabel('欄位類型').selectOption('single-select')
    await page.getByLabel('選項（逗號分隔）').fill('High, Low')
    await page.getByRole('button', { name: '儲存欄位', exact: true }).click()
    await expect(defaultTable.getByRole('columnheader', { name: 'Priority' })).toBeVisible()
    await defaultTable.getByRole('button', { name: '獨立規劃：Priority' }).click()
    await page
      .getByRole('combobox', { name: 'Priority', exact: true })
      .selectOption({ label: 'High' })
    await page.getByRole('button', { name: '儲存欄位值' }).click()
    await expect(defaultTable.getByRole('button', { name: '獨立規劃：Priority' })).toHaveText(
      'High',
    )
    await page.reload()
    await expect(defaultTable.getByRole('button', { name: '獨立規劃：Priority' })).toHaveText(
      'High',
    )
    await defaultTable.getByRole('columnheader', { name: 'Priority' }).getByRole('button').click()
    await page.getByLabel('欄位名稱').fill('Priority revised')
    await page.getByLabel('選項 1', { exact: true }).fill('Urgent')
    await page.getByRole('button', { name: '新增選項' }).click()
    await page.getByLabel('選項 3', { exact: true }).fill('Normal')
    await page.getByRole('button', { name: '儲存欄位', exact: true }).click()
    await expect(
      defaultTable.getByRole('button', { name: '獨立規劃：Priority revised' }),
    ).toHaveText('Urgent')
    await page.reload()
    await expect(
      defaultTable.getByRole('button', { name: '獨立規劃：Priority revised' }),
    ).toHaveText('Urgent')
    await defaultTable
      .getByRole('columnheader', { name: 'Priority revised' })
      .getByRole('button')
      .click()
    await page.getByRole('button', { name: '刪除欄位', exact: true }).click()
    await page.getByRole('button', { name: '確認刪除', exact: true }).click()
    await expect(defaultTable.getByRole('columnheader', { name: 'Priority revised' })).toHaveCount(
      0,
    )
    await page.reload()
    await expect(defaultTable.getByRole('columnheader', { name: 'Priority revised' })).toHaveCount(
      0,
    )
    // Both assertions observe the same reloaded, persisted project state.
    await expect(detail.getByText('專案草稿')).toBeVisible()
    await detail.getByRole('button', { name: '封存項目' }).click()
    await expect(detail.getByRole('button', { name: '還原項目' })).toBeVisible()
    await page.getByRole('link', { name: '查看已封存項目' }).click()
    await page.getByRole('link', { name: '獨立規劃', exact: true }).click()
    await detail.getByRole('button', { name: '還原項目' }).click()
    await expect(detail.getByRole('button', { name: '封存項目' })).toBeVisible()
    await page.getByRole('link', { name: '查看所有項目' }).click()
    await page.getByRole('link', { name: '獨立規劃', exact: true }).click()
    const draftUrl = page.url()
    const personalId = decodeURIComponent(new URL(draftUrl).pathname.split('/')[2])
    const repoName = 'target-' + crypto.randomUUID()
    const destination = await page.request.post('/api/repository/', {
      headers: { origin: new URL(draftUrl).origin },
      data: { ownerId: personalId, name: repoName },
    })
    expect(destination.ok()).toBe(true)
    const repositoryId = (await destination.json()).repository.id
    await detail
      .getByLabel('目的 Repository 網址')
      .fill('/repositories/' + personalId + '/' + repositoryId)
    await detail.getByRole('button', { name: '轉為 Issue' }).click()
    const source = detail.getByRole('link', { name: repoName + ' #1' })
    await expect(source).toBeVisible()
    expect(page.url()).toBe(draftUrl)
    await page.reload()
    await source.click()
    await expect(page).toHaveURL(/issues\/1$/)
    await expect(
      page.getByRole('heading', { name: '#1 獨立規劃 · 開啟', exact: true }),
    ).toBeVisible()
    await expect(page.getByText('Project draft description', { exact: true })).toBeVisible()
  },
)

test(
  '看板、路線圖與儲存視圖在重載後保留規劃結果',
  { tag: '@isolated' },
  async ({ page, request, baseURL, actorScope }) => {
    test.slow()
    const actor = actorScope[0]
    const { url, id, owner } = await prepareProject(
      request,
      baseURL!,
      actor.token,
      '視圖-' + crypto.randomUUID(),
    )
    // Keep a real Issue alongside the draft without replaying the conversion journey.
    const headers = { origin: new URL(url).origin }
    const repo = await request.post('/api/repository/', {
      headers,
      data: { ownerId: owner, name: 'views-' + crypto.randomUUID() },
    })
    expect(repo.ok()).toBe(true)
    const { repository } = await repo.json()
    const created = await request.post(
      '/api/repositories/' +
        encodeURIComponent(owner) +
        '/' +
        encodeURIComponent(repository.id) +
        '/issues/',
      { headers, data: { title: '獨立規劃', requestId: crypto.randomUUID() } },
    )
    expect(created.status()).toBe(201)
    const { issue } = await created.json()
    const added = await request.post('/api/project/manage-issue-items', {
      headers,
      data: { action: 'add', projectId: id, issueId: issue.id },
    })
    expect(await added.json()).toMatchObject({ status: 'ok' })
    await openScopedPage(page, url, actor)
    const defaultTable = page.getByRole('region', { name: '所有項目', exact: true })
    const detail = page.getByRole('complementary', { name: '項目詳情' })
    await page.getByLabel('草稿標題').fill('獨立規劃 Z')
    await page.getByRole('button', { name: '建立草稿' }).click()
    await expect(detail.getByRole('heading', { name: '獨立規劃 Z' })).toBeVisible()
    await page.getByText('新增視圖', { exact: true }).click()
    await page.getByLabel('視圖名稱').fill('工作看板')
    await page.getByLabel('視圖版型').selectOption('board')
    await page.getByRole('button', { name: '建立看板視圖' }).click()
    const board = page.getByRole('region', { name: '工作看板', exact: true })
    await expect(board.getByRole('region', { name: 'Done', exact: true })).toBeVisible()
    await board.getByRole('button', { name: '獨立規劃 Z：Status' }).click()
    await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('done')
    await page.getByRole('button', { name: '儲存欄位值' }).click()
    await expect(
      board
        .getByRole('region', { name: 'Done', exact: true })
        .getByText('獨立規劃 Z', { exact: true }),
    ).toBeVisible()
    await page.reload()
    await expect(
      board
        .getByRole('region', { name: 'Done', exact: true })
        .getByText('獨立規劃 Z', { exact: true }),
    ).toBeVisible()
    await page.goto(url)
    await defaultTable.getByRole('button', { name: '新增欄位' }).click()
    await page.getByLabel('欄位名稱').fill('Sprint')
    await page.getByLabel('欄位類型').selectOption('iteration')
    await page.getByLabel('週期序列起始日').fill('2027-01-01')
    await page.getByRole('button', { name: '產生三個週期' }).click()
    await page.getByLabel('選項 1', { exact: true }).fill('Sprint 1')
    await expect(page.getByLabel('選項 3', { exact: true })).toHaveValue('Iteration 3')
    await page.getByRole('button', { name: '儲存欄位', exact: true }).click()
    await defaultTable.getByRole('button', { name: '獨立規劃 Z：Sprint' }).click()
    await page
      .getByRole('combobox', { name: 'Sprint', exact: true })
      .selectOption({ label: 'Sprint 1 (2027-01-01 – 2027-01-14)' })
    await page.getByRole('button', { name: '儲存欄位值' }).click()
    await expect(defaultTable.getByRole('button', { name: '獨立規劃 Z：Sprint' })).toHaveText(
      'Sprint 1',
    )
    await page.getByText('新增視圖', { exact: true }).click()
    await page.getByLabel('視圖名稱').fill('交付路線圖')
    await page.getByLabel('視圖版型').selectOption('roadmap')
    await page.getByLabel('週期欄位').selectOption({ label: 'Sprint' })
    await page.getByRole('button', { name: '建立路線圖視圖' }).click()
    const roadmap = page.getByRole('region', { name: '交付路線圖', exact: true })
    await expect(roadmap.getByText('2027-01-01 – 2027-01-14', { exact: true })).toBeVisible()
    await expect(
      roadmap
        .getByRole('region', { name: '未安排', exact: true })
        .getByText('獨立規劃', { exact: true }),
    ).toBeVisible()
    await page.reload()
    await expect(roadmap.getByText('2027-01-01 – 2027-01-14', { exact: true })).toBeVisible()
    await page.goto(url)
    await page.getByText('新增視圖', { exact: true }).click()
    await page.getByLabel('視圖名稱').fill('   ')
    await page.getByRole('button', { name: '建立表格視圖' }).click()
    await expect(page.getByRole('alert').filter({ hasText: '請輸入視圖名稱' })).toBeVisible()
    await page.getByLabel('視圖名稱').fill('已篩選的工作')
    await page.getByLabel('視圖標題篩選').fill('獨立')
    await page.getByLabel('項目排序').selectOption('desc')
    await page.getByRole('button', { name: '建立表格視圖' }).click()
    await expect(page).toHaveURL(/views\/[^/?]+$/)
    const viewUrl = page.url()
    await page.reload()
    const table = page.getByRole('table')
    await expect(table.getByRole('columnheader', { name: '項目' })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
    await expect(table.getByRole('link')).toHaveText(['獨立規劃 Z', '獨立規劃'])
    await page.getByText('視圖設定', { exact: true }).click()
    await page.getByLabel('視圖標題篩選').fill('does-not-match')
    await page.getByRole('button', { name: '儲存視圖' }).click()
    await expect(page.getByText('此視圖沒有可見的符合項目。')).toBeVisible()
    await page.getByRole('button', { name: '刪除視圖' }).click()
    await page.getByRole('button', { name: '確認刪除視圖' }).click()
    await expect(page.getByRole('heading', { name: '所有項目' })).toBeVisible()
    await page.goto(viewUrl)
    await expect(page.getByText('找不到可存取的已儲存視圖。')).toBeVisible()
  },
)

test(
  '專案洞察、無效連結與設定生命週期',
  { tag: '@isolated' },
  async ({ page, request, baseURL, actorScope }) => {
    const title = '設定-' + crypto.randomUUID()
    const actor = actorScope[0]
    const { url } = await prepareProject(request, baseURL!, actor.token, title)
    await openScopedPage(page, url, actor)
    await page.getByRole('link', { name: '洞察' }).click()
    const insights = page.getByRole('heading', { name: '洞察' })
    await insights.waitFor()
    await page.reload()
    await insights.waitFor()
    await page.goto(url.replace(/\/$/, '') + '/views/missing')
    await expect(page.getByText('找不到可存取的已儲存視圖。')).toBeVisible()
    await page.goto(url + '?item=missing')
    await expect(page.getByText('找不到可存取的項目。')).toBeVisible()
    await page.getByRole('link', { name: '設定', exact: true }).click()
    await page.getByLabel('專案名稱').fill(title + '-updated')
    await page.getByRole('button', { name: '儲存名稱' }).click()
    await expect(page.getByRole('heading', { name: title + '-updated', exact: true })).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: '關閉專案', exact: true }).click()
    await expect(page.getByRole('button', { name: '重新開啟專案' })).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: '重新開啟專案' }).click()
    await expect(page.getByRole('button', { name: '關閉專案', exact: true })).toBeVisible()
    await page.getByRole('button', { name: '刪除專案' }).click()
    await page.getByRole('button', { name: '確認刪除' }).click()
    await expect(page.getByRole('button', { name: '建立專案' })).toBeVisible()
    await page.goto(url)
    await expect(page.getByText('找不到可存取的專案。')).toBeVisible()
  },
)

test(
  '單選預設僅套用新項目，移除選項後重讀為未設定',
  { tag: '@isolated' },
  async ({ page, request, baseURL, actorScope }) => {
    const title = 'Field defaults-' + crypto.randomUUID()
    const actor = actorScope[0]
    const { url } = await prepareProject(request, baseURL!, actor.token, title)
    await openScopedPage(page, url, actor)
    const table = page.getByRole('region', { name: '所有項目', exact: true })
    await table.getByLabel('草稿標題').fill('Old')
    await table.getByRole('button', { name: '建立草稿' }).click()
    await table.getByRole('button', { name: '新增欄位' }).click()
    await page.getByLabel('欄位名稱').fill('Priority')
    await page.getByLabel('欄位類型').selectOption('single-select')
    await page.getByLabel('選項（逗號分隔）').fill('High, Low')
    await page.getByLabel('新項目預設值').selectOption({ label: 'High' })
    await page.getByRole('button', { name: '儲存欄位', exact: true }).click()
    await expect(table.getByRole('button', { name: 'Old：Priority' })).toHaveText('—')
    await table.getByLabel('草稿標題').fill('New')
    await table.getByRole('button', { name: '建立草稿' }).click()
    await expect(table.getByRole('button', { name: 'New：Priority' })).toHaveText('High')
    await table.getByRole('columnheader', { name: 'Priority' }).getByRole('button').click()
    await page.getByRole('button', { name: '移除 High', exact: true }).click()
    await page.getByRole('button', { name: '儲存欄位', exact: true }).click()
    await expect(table.getByRole('button', { name: 'New：Priority' })).toHaveText('—')
    await page.reload()
    await expect(table.getByRole('button', { name: 'New：Priority' })).toHaveText('—')
    await table.getByLabel('草稿標題').fill('Third')
    await table.getByRole('button', { name: '建立草稿' }).click()
    await expect(table.getByRole('button', { name: 'Third：Priority' })).toHaveText('—')
  },
)

test(
  'Tasks 與 Calendar 操作同一 Project 來源，不建立獨立待辦副本',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.slow()
    const title = 'Tools project-' + crypto.randomUUID()
    await openScopedPage(page, baseURL!, actorScope[0])
    const response = await page.request.post('/api/project/create-project', {
      headers: { origin: new URL(page.url()).origin },
      data: { title, requestId: crypto.randomUUID() },
    })
    expect(response.ok()).toBe(true)
    await page.goto('/tools/tasks')
    const work = page.getByRole('region', { name: 'Project 工作項目' })
    await work.getByLabel('目標專案').selectOption({ label: title })
    const table = work.getByRole('region', { name: '所有項目', exact: true })
    await table.getByLabel('草稿標題').fill('Shared deadline')
    await table.getByRole('button', { name: '建立草稿' }).click()
    await expect(table.getByRole('row', { name: /Shared deadline/ })).toHaveCount(1)
    await table.getByRole('button', { name: '新增欄位' }).click()
    await page.getByLabel('欄位名稱').fill('Launch')
    await page.getByLabel('欄位類型').selectOption('date')
    await page.getByRole('button', { name: '儲存欄位', exact: true }).click()
    await table.getByRole('button', { name: 'Shared deadline：Launch' }).click()
    await page.getByLabel('Launch', { exact: true }).fill('2027-02-03')
    await page.getByRole('button', { name: '儲存欄位值' }).click()
    await expect(table.getByRole('button', { name: 'Shared deadline：Launch' })).toHaveText(
      '2027-02-03',
    )
    await expect(page.getByRole('region', { name: '個人待辦', exact: true })).not.toContainText(
      'Shared deadline',
    )
    await page
      .getByRole('group', { name: '專案', exact: true })
      .getByRole('link', { name: title, exact: true })
      .click()
    const source = page.getByRole('region', { name: '所有項目', exact: true })
    await expect(source.getByRole('row', { name: /Shared deadline/ })).toHaveCount(1)
    await expect(source.getByRole('button', { name: 'Shared deadline：Launch' })).toHaveText(
      '2027-02-03',
    )
    await page.goto('/tools/calendar')
    const calendar = page.getByRole('region', { name: 'Project 日期與 Roadmap' })
    await calendar.getByLabel('目標專案').selectOption({ label: title })
    const agenda = calendar.getByRole('region', { name: 'Project 日期與週期' })
    await expect(agenda.getByRole('listitem').filter({ hasText: 'Shared deadline' })).toContainText(
      '2027-02-03',
    )
    await expect(agenda.getByRole('listitem').filter({ hasText: 'Shared deadline' })).toHaveCount(1)

    // Explicit handover, not a second task copy: use the original deadline in a selected field.
    await page.goto('/tools/tasks')
    const personal = page.getByRole('region', { name: '個人待辦', exact: true })
    await personal.getByRole('button', { name: '建立待辦' }).click()
    await personal.getByLabel('名稱', { exact: true }).fill('Handover task')
    await personal.getByLabel('日期', { exact: true }).fill('2027-02-05')
    await personal.getByRole('button', { name: '建立', exact: true }).click()
    const row = personal.getByRole('listitem').filter({ hasText: 'Handover task' })
    await row.getByRole('button', { name: '移入專案', exact: true }).click()
    const move = personal.getByRole('region', { name: '移入專案', exact: true })
    await move.getByLabel('目標專案').selectOption({ label: title })
    await expect(move.getByRole('button', { name: '確認移入' })).toBeDisabled()
    await move.getByLabel('期限欄位').selectOption({ label: 'Launch' })
    await move.getByRole('button', { name: '確認移入' }).click()
    await expect(row).toHaveCount(0)
    await page.reload()
    await expect(personal).not.toContainText('Handover task')
    await page
      .getByRole('group', { name: '專案', exact: true })
      .getByRole('link', { name: title, exact: true })
      .click()
    const moved = page.getByRole('region', { name: '所有項目', exact: true })
    await expect(moved.getByRole('row', { name: /Handover task/ })).toHaveCount(1)
    await expect(moved.getByRole('button', { name: 'Handover task：Launch' })).toHaveText(
      '2027-02-05',
    )
    await expect(moved.getByRole('button', { name: 'Handover task：Status' })).toHaveText('Todo')
  },
)
