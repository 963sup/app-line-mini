import { expect } from '@playwright/test'
import { workspaceMenuPages } from '../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts'
import {
  openScopedPage,
  scopeBrowserContext,
  scopedTest as test,
} from '../support/browser-firebase.ts'

test('Rich Menu 18 格直達目的頁，返回及重新整理不代送操作', async ({
  page,
  baseURL,
  actorScope,
}) => {
  test.setTimeout(120_000)
  const origin = new URL(baseURL!).origin
  const home = origin + '/home'
  await openScopedPage(page, home, actorScope[0])
  const ownerId = actorScope[0].accountId
  const name = 'Menu ' + crypto.randomUUID()
  const created = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId, name },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const headings = [
    '儀表板',
    '所有議題',
    '所有討論',
    '所有專案',
    '月曆',
    '所有儲存庫',
    '簽到',
    '移動',
    '簽退',
    '待辦',
    '休息',
    '通報',
    '請假',
    '審批',
    '補卡',
    '申請',
    '預約',
    '動態',
  ]
  const tiles = workspaceMenuPages(origin).flatMap((menu) => menu.sections)
  expect(tiles).toHaveLength(headings.length)
  const homeAction = page.getByRole('button', { name: '建立程式庫', exact: true })
  await expect(homeAction).toBeVisible()
  for (const [index, tile] of tiles.entries()) {
    await test.step(tile.title, async () => {
      expect(tile.kind).toBe('uri')
      await page.goto(tile.value)
      const heading = page.getByRole('heading', { level: 1, name: headings[index], exact: true })
      await expect(heading).toBeVisible()
      await expect(page).toHaveURL(tile.value)
      if (tile.title === '知識') {
        const wiki = page.locator('.mini-app-content').getByRole('link', { name, exact: true })
        await wiki.click()
        await expect(page).toHaveURL((url) => url.pathname.endsWith('/' + repository.id + '/wiki'))
        await expect(page.getByLabel('Wiki 路徑')).toBeVisible()
        await page.goBack()
        await expect(page).toHaveURL(tile.value)
        await expect(wiki).toBeVisible()
      }
      if (tile.title === '通報' || tile.title === '預約') {
        const source = page.getByRole('combobox', { name: '目標儲存庫', exact: true })
        await expect(source).toHaveValue('')
        await source.selectOption(repository.id)
        await expect(
          page.getByRole('button', {
            name: tile.title === '通報' ? '通報' : '確認預約',
            exact: true,
          }),
        ).toBeVisible()
        await page.reload()
        await expect(heading).toBeVisible()
        await expect(source).toHaveValue('')
      }
      await page.goBack()
      await expect(page).toHaveURL(home)
      await expect(homeAction).toBeVisible()
    })
  }
  const { adminFirestore } = await import('../../src/infrastructure/index.server.ts')
  const db = adminFirestore()
  for (const collection of ['issues', 'scheduleAppointments']) {
    const rows = await db.collection(collection).where('repositoryId', '==', repository.id).get()
    expect(rows.empty, collection).toBe(true)
  }
})

test(
  'Rich Menu 人力快捷操作及通報沿用來源交易',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(120_000)
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    const ownerId = 'organization:' + crypto.randomUUID()
    const name = 'Quick work ' + crypto.randomUUID()
    const headers = { origin }
    expect(
      (
        await page.request.post('/api/account/manage-owners', {
          headers,
          data: { action: 'create', accountId: ownerId, name: 'Quick owner' },
        })
      ).ok(),
    ).toBe(true)
    const created = await page.request.post('/api/repository/', {
      headers,
      data: { ownerId, name },
    })
    expect(created.ok()).toBe(true)
    const { repository } = await created.json()
    const visit = async (action: string) => {
      await page.goto('/quick/participation?action=' + action)
      const choice = page.getByRole('button', { name: name + ' · ' + ownerId, exact: true })
      const heading = page.getByRole('heading', { name, exact: true })
      await expect(heading.or(choice)).toBeVisible()
      if (await choice.isVisible()) await choice.click()
      await expect(heading).toBeVisible()
      await expect(page.getByRole('button', { name: '切換側欄' })).toHaveCount(0)
    }
    const success = async () =>
      expect(page.getByRole('status').filter({ hasText: '操作已完成' })).toBeVisible()
    await page.goto('/quick/participation?action=check-out')
    await expect(page.getByText('目前沒有可簽退的場次。')).toBeVisible()
    const alternate = 'Other ' + crypto.randomUUID()
    expect(
      (
        await page.request.post('/api/repository/', { headers, data: { ownerId, name: alternate } })
      ).ok(),
    ).toBe(true)
    await visit('check-in')
    const save = page.getByRole('button', { name: '設為預設工作庫', exact: true })
    const clear = page.getByRole('button', { name: '清除預設工作庫', exact: true })
    await save.click()
    await expect(clear).toBeEnabled()
    await page.reload()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await clear.click()
    await expect(save).toBeEnabled()
    await page.getByRole('button', { name: '選擇儲存庫', exact: true }).click()
    await page.getByRole('button', { name: alternate + ' · ' + ownerId, exact: true }).click()
    await save.click()
    await expect(clear).toBeEnabled()
    await page.reload()
    await expect(page.getByRole('heading', { name: alternate, exact: true })).toBeVisible()
    await page.getByRole('button', { name: '選擇儲存庫', exact: true }).click()
    const choice = page.getByRole('button', { name: name + ' · ' + ownerId, exact: true })
    const checkIn = page.getByRole('button', { name: '簽到', exact: true })
    await expect(choice).toBeVisible()
    if (await choice.isVisible()) await choice.click()
    await expect(checkIn).toBeEnabled()
    await checkIn.click()
    await success()
    for (const [intent, start, end] of [
      ['movement', '開始移動', '結束移動'],
      ['break', '開始休息', '結束休息'],
    ]) {
      await visit(intent)
      await page.getByRole('button', { name: start, exact: true }).click()
      await success()
      await visit(intent)
      await page.getByRole('button', { name: end, exact: true }).click()
      await success()
    }
    await visit('check-out')
    await page.getByRole('button', { name: '簽退', exact: true }).click()
    await success()
    await page.getByRole('link', { name: '我的活動紀錄', exact: true }).click()
    await expect(page.getByRole('row')).toHaveCount(2)
    await expect(page.getByText('未簽退', { exact: true })).toHaveCount(0)
    const now = Date.now()
    const input = (at: number) =>
      new Date(at - new Date(at).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    for (const [intent, button] of [
      ['leave', '申請請假'],
      ['correction', '申請補卡'],
    ]) {
      await visit(intent)
      await page.getByLabel('開始（裝置時間）').fill(input(now - 7200000))
      await page.getByLabel('結束（裝置時間）').fill(input(now - 3600000))
      await page.getByLabel('原因', { exact: true }).fill('Quick ' + intent)
      await page.getByRole('button', { name: button, exact: true }).click()
      await success()
    }
    await page.goto('/quick/report')
    await page.getByLabel('業務帳戶').selectOption(ownerId)
    await page
      .getByRole('combobox', { name: '目標儲存庫', exact: true })
      .selectOption(repository.id)
    await page.getByRole('button', { name: '通報', exact: true }).click()
    const title = 'Quick report ' + crypto.randomUUID()
    await page.getByLabel('Issue 標題', { exact: true }).fill(title)
    const issues =
      origin + '/api/repositories/' + encodeURIComponent(ownerId) + '/' + repository.id + '/issues'
    const sent = page.waitForResponse((r) => r.url() === issues && r.request().method() === 'POST')
    await page.getByRole('button', { name: '建立 Issue', exact: true }).click()
    await success()
    const first = await sent
    expect(first.status()).toBe(201)
    const { issue } = await first.json()
    const report = first.request().postDataJSON()
    const replay = await page.request.post(issues, { headers, data: report })
    expect(replay.status()).toBe(201)
    expect((await replay.json()).issue).toEqual(issue)
    const changed = await page.request.post(issues, {
      headers,
      data: { ...report, title: title + ' changed' },
    })
    expect(changed.status()).toBe(409)
    const reread = await page.request.get(issues, {
      headers,
      params: { expectedSubject: report.expectedSubject },
    })
    expect((await reread.json()).issues).toMatchObject([{ title, number: issue.number }])
    await page.getByRole('link', { name: /建立 Issue #/ }).click()
    await expect(page.getByText(title, { exact: false }).first()).toBeVisible()
  },
)

test(
  'Rich Menu 審批只顯示有權處理的請假與補卡',
  { tag: '@isolated' },
  async ({ page, browser, baseURL, actorScope, scope }) => {
    test.setTimeout(120_000)
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    const ownerId = 'organization:' + crypto.randomUUID()
    const name = 'Review ' + crypto.randomUUID()
    const headers = { origin }
    expect(
      (
        await page.request.post('/api/account/manage-owners', {
          headers,
          data: { action: 'create', accountId: ownerId, name: 'Review owner' },
        })
      ).ok(),
    ).toBe(true)
    const created = await page.request.post('/api/repository/', {
      headers,
      data: { ownerId, name },
    })
    expect(created.ok()).toBe(true)
    const member = await browser.newContext()
    await scopeBrowserContext(member, origin, scope)
    try {
      const applicant = await member.newPage()
      await openScopedPage(applicant, origin, actorScope[1])
      const added = await page.request.post('/api/iam/change-owner-eligibility', {
        headers,
        data: {
          action: 'add-member',
          accountId: ownerId,
          expectedVersion: 1,
          userId: actorScope[1].accountId,
        },
      })
      expect(added.ok()).toBe(true)
      const now = Date.now()
      const time = (at: number) =>
        new Date(at - new Date(at).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
      for (const [action, label] of [
        ['leave', '申請請假'],
        ['correction', '申請補卡'],
      ]) {
        await applicant.goto('/quick/participation?action=' + action)
        const heading = applicant.getByRole('heading', { name, exact: true })
        const choice = applicant.getByRole('button', { name: name + ' · ' + ownerId, exact: true })
        await expect(heading.or(choice)).toBeVisible()
        if (await choice.isVisible()) await choice.click()
        await applicant.getByLabel('開始（裝置時間）').fill(time(now - 7200000))
        await applicant.getByLabel('結束（裝置時間）').fill(time(now - 3600000))
        await applicant.getByLabel('原因', { exact: true }).fill('Review ' + action)
        await applicant.getByRole('button', { name: label, exact: true }).click()
        await expect(applicant.getByRole('status').filter({ hasText: '操作已完成' })).toBeVisible()
      }
      await applicant.goto('/quick/participation?action=review')
      await expect(applicant.getByText('目前沒有符合資格的作業。')).toBeVisible()
      await expect(applicant.getByRole('button', { name: '核准', exact: true })).toHaveCount(0)
      await page.goto('/quick/participation?action=review')
      const heading = page.getByRole('heading', { name, exact: true })
      const choice = page.getByRole('button', { name: name + ' · ' + ownerId, exact: true })
      await expect(heading.or(choice)).toBeVisible()
      if (await choice.isVisible()) await choice.click()
      await expect(page.getByRole('link', { name: '財務審批' })).toHaveAttribute(
        'href',
        '/finance/approvals',
      )
      const leave = page.getByRole('listitem').filter({ hasText: 'Review leave' })
      const correction = page.getByRole('listitem').filter({ hasText: 'Review correction' })
      await leave.getByRole('button', { name: '核准', exact: true }).click()
      await expect(leave).toHaveCount(0)
      await correction.getByRole('button', { name: '拒絕', exact: true }).click()
      await expect(correction).toHaveCount(0)
      await applicant.goto('/quick/participation?action=leave')
      await expect(
        applicant.getByRole('listitem').filter({ hasText: 'Review leave' }),
      ).toContainText('已核准')
      await applicant.goto('/quick/participation?action=correction')
      await expect(
        applicant.getByRole('listitem').filter({ hasText: 'Review correction' }),
      ).toContainText('已拒絕')
    } finally {
      await member.close()
    }
  },
)

test(
  'Rich Menu 預約由既有 Actions 到期建立待辦，取消不建立來源',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    const subject = actorScope[0].accountId
    const name = 'Appointment ' + crypto.randomUUID()
    const headers = { origin }
    const created = await page.request.post('/api/repository/', {
      headers,
      data: { ownerId: subject, name },
    })
    expect(created.ok()).toBe(true)
    const { repository } = await created.json()
    const path =
      '/quick/appointment?ownerId=' + encodeURIComponent(subject) + '&repositoryId=' + repository.id
    await page.goto(path)
    await expect(page.getByRole('heading', { name: '預約', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: '切換側欄' })).toHaveCount(0)
    const { adminFirestore } = await import('../../src/infrastructure/index.server.ts')
    const { processDueAppointments } =
      await import('../../src/bootstrap/operations/repository/actions/appointment.server.ts')
    const { performTask } =
      await import('../../src/bootstrap/operations/project/task/task.server.ts')
    const db = adminFirestore()
    const at = Math.ceil((Date.now() + 120000) / 60000) * 60000
    const deviceTime = new Date(at - new Date(at).getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16)
    async function reserve(title: string) {
      await page.getByLabel('名稱', { exact: true }).fill(title)
      await page.getByLabel('執行時間（裝置時間）', { exact: true }).fill(deviceTime)
      await page.getByRole('button', { name: '確認預約', exact: true }).click()
      const row = page.getByRole('listitem').filter({ hasText: title })
      await expect(row).toContainText('待執行')
      return row
    }
    const one = await reserve('Execute once')
    const two = await reserve('Cancel once')
    await two.getByRole('button', { name: '取消預約', exact: true }).click()
    await expect(two).toContainText('已取消')
    const listTasks = async () => {
      const result = await performTask(
        { subject },
        { subject, ownerId: subject, repositoryId: repository.id, action: 'list' },
        db,
      )
      expect(result.status).toBe('ok')
      if (result.status !== 'ok' || !('rows' in result)) throw Error('Missing tasks')
      return result.rows.map((row) => row.title)
    }
    expect(await listTasks()).toEqual([])
    await page.reload()
    await expect(one).toContainText('待執行')
    expect(await processDueAppointments(db, at - 1)).toBe(0)
    expect(await listTasks()).toEqual([])
    expect(await processDueAppointments(db, at)).toBe(0)
    expect(await processDueAppointments(db, at)).toBe(0)
    await page.getByRole('button', { name: '重新讀取', exact: true }).click()
    await expect(one).toContainText('已執行')
    await expect(two).toContainText('已取消')
    expect(await listTasks()).toEqual(['Execute once'])
    await page.goto(
      '/repositories/' + encodeURIComponent(subject) + '/' + repository.id + '/actions',
    )
    await page.getByRole('link', { name: '預約', exact: true }).click()
    await expect(one).toContainText('已執行')
  },
)
