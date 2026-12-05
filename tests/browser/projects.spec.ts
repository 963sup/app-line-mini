import { loginWithLine } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { mockOwnerToken } from '../../mocks/config/mock-values.ts'

test('LINE 身分交換失敗會顯示階段，重試可完成登入', async ({ page }) => {
  await page.route('**/api/firebase-token', (route) => route.fulfill({ status: 503 }), {
    times: 1,
  })
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'LINE 身分交換失敗（HTTP 503）。' }))
    .toBeVisible()
  await page.getByRole('button', { name: '重試', exact: true }).click()
  await expect(page.getByRole('button', { name: '建立 Repository' })).toBeVisible()
})

test('個人專案查詢以目前的 Session 辨識 Owner', async ({ page }) => {
  await page.goto('/')
  const query = () =>
    page.evaluate(async () => {
      const response = await fetch('/api/project/list-my-projects', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      })
      return { code: response.status, body: await response.json() }
    })
  expect((await query()).code).toBe(401)
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: '建立 Repository' })).toBeVisible()
  const mismatch = await page.request.post('/api/project/list-my-projects', {
    headers: { origin: new URL(page.url()).origin },
    data: { expectedSubject: 'previous-session' },
  })
  expect(mismatch.status()).toBe(403)
  expect(await query()).toEqual({ code: 200, body: { status: 'ok', projects: [] } })
})

test('個人專案清單失敗時仍可建立並重新讀回', async ({ page }) => {
  const title = '離線清單-' + crypto.randomUUID()
  let failFirstRead = true
  await page.route('**/_serverFn/**', (route) => {
    if (failFirstRead && route.request().method() === 'POST' &&
        route.request().postData()?.includes('expectedSubject')) {
      return route.fulfill({ status: 503, contentType: 'text/plain', body: 'Service Unavailable' })
    }
    return route.continue()
  })
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  const group = page.getByLabel('Projects', { exact: true })
  await expect(group.getByRole('alert')).toContainText('Service Unavailable')
  await group.getByRole('button', { name: '建立 Project' }).click()
  await group.getByLabel('專案名稱').fill(title)
  await group.getByRole('button', { name: '建立', exact: true }).click()
  await expect(group.getByLabel('專案名稱')).toHaveCount(0)
  failFirstRead = false
  await group.getByRole('button', { name: '重試' }).click()
  await expect(group.getByRole('link', { name: title })).toBeVisible()
})

test('個人側欄以名稱顯示實際建立的專案', async ({ page }) => {
  // This lifecycle covers multiple full page loads; each step keeps its normal assertion deadline.
  test.slow()
  const title = '發布計畫-' + crypto.randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  const projects = page.getByLabel('Projects', { exact: true })
  await expect(projects.getByRole('button', { name: '建立 Project' })).toBeVisible()
  const response = await page.request.post('/api/project/create-project', {
    headers: { origin: new URL(page.url()).origin },
    data: { title, requestId: crypto.randomUUID() },
  })
  expect(response.ok()).toBe(true)
  const { project } = await response.json()
  await page.reload()
  await expect(projects.getByText(title, { exact: true })).toBeVisible()
  await expect(projects).not.toContainText('#' + project.number)
  await projects.getByRole('link', { name: title }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  const url = page.url()
  await page.getByLabel('草稿標題').fill('獨立規劃')
  await page.getByRole('button', { name: '建立草稿' }).click()
  const detail = page.getByRole('complementary', { name: '項目詳情' })
  await expect(detail.getByRole('heading', { name: '獨立規劃' })).toBeVisible()
  await page.reload()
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
  const personalId = decodeURIComponent(new URL(draftUrl).pathname.split('/')[2]!)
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
  await expect(page.getByRole('heading', { name: '#1 獨立規劃 · 開啟', exact: true })).toBeVisible()
  await page.goto(draftUrl)
  await page.getByText('新增視圖', { exact: true }).click()
  await page.getByLabel('視圖名稱').fill('已篩選的工作')
  await page.getByLabel('視圖標題篩選').fill('獨立')
  await page.getByRole('button', { name: '建立表格視圖' }).click()
  await expect(page).toHaveURL(/views\/[^/?]+$/)
  const viewUrl = page.url()
  await page.reload()
  await expect(page.getByRole('table').getByRole('link', { name: '獨立規劃' })).toBeVisible()
  await page.getByText('視圖設定', { exact: true }).click()
  await page.getByLabel('視圖標題篩選').fill('does-not-match')
  await page.getByRole('button', { name: '儲存視圖' }).click()
  await expect(page.getByText('此視圖沒有可見的符合項目。')).toBeVisible()
  await page.getByRole('button', { name: '刪除視圖' }).click()
  await page.getByRole('button', { name: '確認刪除視圖' }).click()
  await expect(page.getByRole('heading', { name: '所有項目' })).toBeVisible()
  await page.goto(viewUrl)
  await expect(page.getByText('找不到可存取的已儲存視圖。')).toBeVisible()

  await page.getByRole('link', { name: 'Insights' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Insights' })).toBeVisible()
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
  await expect(page.getByRole('button', { name: '建立 Project' })).toBeVisible()
  await page.goto(url)
  await expect(page.getByText('找不到可存取的專案。')).toBeVisible()
})

test('個人可從側欄建立專案並在重新整理後查看', async ({ page }) => {
  const title = '專案-' + crypto.randomUUID()
  const submissions: string[] = []
  page.on('request', (request) => {
    if (
      request.method() === 'POST' &&
      new URL(request.url()).pathname.startsWith('/_serverFn/') &&
      request.postData()?.includes(title)
    ) {
      submissions.push(request.postData() ?? '')
    }
  })
  await page.addInitScript((title) => {
    const originalFetch = window.fetch.bind(window)
    let dropResponse = true
    window.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, window.location.href)
      const response = await originalFetch(input, init)
      if (
        dropResponse &&
        init?.method === 'POST' &&
        url.pathname.startsWith('/_serverFn/') &&
        typeof init.body === 'string' &&
        init.body.includes(title) &&
        response.ok
      ) {
        dropResponse = false
        await response.arrayBuffer()
        throw new TypeError('模擬建立成功後連線中斷')
      }
      return response
    }
  }, title)
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  const projects = page.getByLabel('Projects', { exact: true })
  await projects.getByRole('button', { name: '建立 Project' }).click()
  await projects.getByLabel('專案名稱').fill(title)
  await projects.getByRole('button', { name: '建立', exact: true }).click()
  await expect(projects.getByRole('alert')).toContainText('模擬建立成功後連線中斷')
  await projects.getByRole('button', { name: '確認建立結果' }).click()
  await expect(projects).toContainText(title)
  expect(submissions).toHaveLength(2)
  expect(submissions[1]).toBe(submissions[0])
  await page.reload()
  await expect(projects.getByRole('listitem').filter({ hasText: title })).toHaveCount(1)
})

test('空組織顯示 Projects，組織專案與個人清單分開', async ({ page, request }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: /^切換帳戶，/ })).toBeVisible()
  const organizationId = 'organization:' + crypto.randomUUID()
  const headers = { origin: new URL(page.url()).origin }
  const post = (path: string, data: object) => page.request.post('/api/' + path, { headers, data })
  expect((await post('project/list-my-projects', { organizationId })).status()).toBe(403)
  expect(
    (
      await post('project/create-project', {
        organizationId,
        title: '私人',
        requestId: crypto.randomUUID(),
      })
    ).status(),
  ).toBe(403)
  expect(
    (
      await post('account/manage-owners', {
        action: 'create',
        accountId: organizationId,
        name: '組織專案測試',
      })
    ).ok(),
  ).toBe(true)
  await page.goto('/?' + new URLSearchParams({ workspace: organizationId }))
  const projects = page.getByLabel('Projects', { exact: true })
  await expect(projects).toContainText('尚無專案')
  await projects.getByRole('button', { name: '建立 Project' }).click()
  const title = '組織專案-' + crypto.randomUUID()
  await projects.getByLabel('專案名稱').fill(title)
  await projects.getByRole('button', { name: '建立', exact: true }).click()
  await expect(projects).toContainText(title)
  await page.reload()
  await expect(projects).toContainText(title)
  const personal = await post('project/list-my-projects', {})
  expect(
    (await personal.json()).projects.map((project: { title: string }) => project.title),
  ).not.toContain(title)
  const login = await loginWithLine(request, headers.origin, mockOwnerToken)
  expect(
    (
      await post('iam/change-owner-eligibility', {
        action: 'add-member',
        accountId: organizationId,
        userId: login,
        expectedVersion: 1,
      })
    ).ok(),
  ).toBe(true)
  const listed = await request.post('/api/project/list-my-projects', {
    headers,
    data: { organizationId },
  })
  expect(await listed.json()).toMatchObject({ canCreate: false, projects: [{ title }] })
  const denied = await request.post('/api/project/create-project', {
    headers,
    data: { organizationId, title: '不可建立', requestId: crypto.randomUUID() },
  })
  expect(denied.status()).toBe(403)
  const id = (await (await post('project/list-my-projects', { organizationId })).json()).projects[0]
    .id
  const renamed = title + '-renamed'
  expect(
    (
      await request.post('/api/project/manage', {
        headers,
        data: { action: 'rename', organizationId, id, title: renamed },
      })
    ).status(),
  ).toBe(403)
  expect(
    (
      await post('project/manage', { action: 'rename', organizationId, id, title: renamed })
    ).status(),
  ).toBe(200)
  expect(await (await post('project/list-my-projects', { organizationId })).json()).toMatchObject({
    projects: [{ id, title: renamed }],
  })
  expect((await post('project/manage', { action: 'delete', organizationId, id })).status()).toBe(
    200,
  )
  expect(await (await post('project/list-my-projects', { organizationId })).json()).toMatchObject({
    projects: [],
  })
})
