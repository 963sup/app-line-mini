import {
  loginWithLine,
  openScopedPage,
  readAccountId,
  refreshScopedAccess,
  scopedTest,
} from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'

scopedTest(
  'LINE 身分交換失敗會顯示階段，重試可完成登入',
  { tag: '@isolated' },
  async ({ page }) => {
    await page.route('**/api/firebase-token', (route) => route.fulfill({ status: 503 }), {
      times: 1,
    })
    await page.goto('/')
    await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
    await expect(
      page.getByRole('alert').filter({ hasText: 'LINE 身分交換失敗（HTTP 503）。' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '重試', exact: true }).click()
    await expect(page.getByRole('button', { name: '建立程式庫' })).toBeVisible()
  },
)

scopedTest('個人專案查詢以目前的 Session 辨識 Owner', { tag: '@isolated' }, async ({ page }) => {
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
  await expect(page.getByRole('button', { name: '建立程式庫' })).toBeVisible()
  const mismatch = await page.request.post('/api/project/list-my-projects', {
    headers: { origin: new URL(page.url()).origin },
    data: { expectedSubject: 'previous-session' },
  })
  expect(mismatch.status()).toBe(403)
  const title = 'Session-' + crypto.randomUUID()
  const created = await page.request.post('/api/project/create-project', {
    headers: { origin: new URL(page.url()).origin },
    data: { title, requestId: crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  expect(await query()).toEqual({
    code: 200,
    body: { status: 'ok', projects: expect.arrayContaining([expect.objectContaining({ title })]) },
  })
})

scopedTest('個人專案清單失敗時仍可建立並重新讀回', { tag: '@isolated' }, async ({ page }) => {
  const title = '離線清單-' + crypto.randomUUID()
  let listUnavailable = true
  await page.route('**/_serverFn/**', (route) => {
    if (
      listUnavailable &&
      route.request().method() === 'POST' &&
      route.request().postData()?.includes('expectedSubject')
    ) {
      return route.fulfill({ status: 503, contentType: 'text/plain', body: 'Service Unavailable' })
    }
    return route.continue()
  })
  await page.goto('/')
  await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.startsWith('/_serverFn/') &&
        response.status() === 503 &&
        response.request().postData()?.includes('expectedSubject') === true,
    ),
    page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click(),
  ])
  const group = page.getByRole('group', { name: '專案', exact: true })
  await expect(group.getByRole('alert')).toContainText('Service Unavailable')
  const retry = group.getByRole('button', { name: '重試', exact: true })
  await expect(retry).toHaveAttribute('data-slot', 'button')
  await expect(retry).toHaveClass(/border-border/)
  await expect(retry).toHaveCSS('height', '28px')
  await group.getByRole('button', { name: '建立專案' }).click()
  await page.getByRole('dialog').getByLabel('專案名稱').fill(title)
  await page.getByRole('dialog').getByRole('button', { name: '建立專案', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  listUnavailable = false
  await page.reload()
  await expect(group.getByRole('link', { name: title })).toBeVisible()
})

scopedTest('專案詳情與側欄共用一次來源查詢', async ({ page, baseURL, actorScope }) => {
  const origin = new URL(baseURL!).origin
  await openScopedPage(page, origin, actorScope[0])
  const ownerId = await readAccountId(page.request, origin)
  const title = '共用查詢-' + crypto.randomUUID()
  const created = await page.request.post('/api/project/create-project', {
    headers: { origin },
    data: { title, requestId: crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { project } = await created.json()
  const itemTitle = '共用讀取項目'
  await adminFirestore()
    .collection('projects')
    .doc(project.id)
    .collection('items')
    .doc('probe')
    .set({
      kind: 'draft',
      title: itemTitle,
    })
  // Measure two observers in one established authorization scope, not the intentional
  // cold-start revalidation when the first authoritative access snapshot arrives.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/projects/${encodeURIComponent(ownerId)}`)
  const link = page
    .getByRole('region', { name: 'Project list' })
    .getByRole('link', { name: title, exact: true })
  await expect(link).toBeVisible()
  await refreshScopedAccess(page, ownerId)
  await expect(link).toBeVisible()
  let detailReads = 0
  await page.route('**/_serverFn/**', async (route) => {
    if ((route.request().postData() ?? '').includes('"projectNumber"')) detailReads++
    await route.continue()
  })
  await link.click()
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  expect(detailReads).toBe(1)
  // The mobile sidebar mounts its observer after the active detail read has finished.
  await page.getByRole('button', { name: '切換側欄' }).click()
  const sidebar = page
    .getByRole('dialog', { name: '側欄' })
    .getByRole('group', { name: '專案', exact: true })
  await expect(sidebar.getByText(title + ' 的內容', { exact: true })).toBeVisible()
  await expect(sidebar.getByText(itemTitle, { exact: true })).toBeVisible()
  expect(detailReads).toBe(1)
})

scopedTest(
  '專案側欄只讀摘要，展開才取得單筆專案內容',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    const title = '延遲載入-' + crypto.randomUUID()
    const created = await page.request.post('/api/project/create-project', {
      headers: { origin },
      data: { title, requestId: crypto.randomUUID() },
    })
    expect(created.ok()).toBe(true)
    const { project } = await created.json()
    const itemTitle = '延遲項目-' + crypto.randomUUID()
    await adminFirestore()
      .collection('projects')
      .doc(project.id)
      .collection('items')
      .doc('probe')
      .set({
        kind: 'draft',
        title: itemTitle,
      })
    const requests: Array<{ path: string; payload: string }> = []
    const scripts = new Set<string>()
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.origin === origin && request.resourceType() === 'script') scripts.add(url.pathname)
      const path = url.pathname
      if (path.startsWith('/_serverFn/')) {
        requests.push({ path, payload: request.postData() ?? '' })
      }
    })
    await page.goto('/')
    const sidebar = page.getByRole('group', { name: '專案', exact: true })
    const disclosure = sidebar.getByText(title + ' 的內容', { exact: true })
    await expect(disclosure).toBeVisible()
    const summary = requests.find(({ payload }) => payload.includes('"summaryOnly"'))
    expect(summary).toBeDefined()
    const projectReads = () => requests.filter(({ path }) => path === summary!.path)
    expect(projectReads().every(({ payload }) => payload.includes('"summaryOnly"'))).toBe(true)
    await expect(sidebar.getByText(itemTitle, { exact: true })).toHaveCount(0)
    const contentsRequested = () =>
      [...scripts].some((path) => path.endsWith('/sidebar-project-items.tsx'))
    expect(contentsRequested()).toBe(false)
    await disclosure.click()
    await expect(sidebar.getByText(itemTitle, { exact: true })).toBeVisible()
    expect(contentsRequested()).toBe(true)
    const detailReads = projectReads().filter(({ payload }) => !payload.includes('"summaryOnly"'))
    expect(detailReads).toHaveLength(1)
    expect(detailReads[0]?.payload).toContain('"projectNumber"')
    await disclosure.click()
    await expect(sidebar.getByText(itemTitle, { exact: true })).toHaveCount(0)
  },
)

scopedTest(
  '長專案視圖可捲動至最後一列並切換完整表格',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    const ownerId = await readAccountId(page.request, origin)
    const response = await page.request.post('/api/project/create-project', {
      headers: { origin },
      data: { title: '長視圖-' + crypto.randomUUID(), requestId: crypto.randomUUID() },
    })
    expect(response.ok()).toBe(true)
    const { project } = await response.json()
    const db = adminFirestore()
    const batch = db.batch()
    for (let number = 1; number <= 75; number++) {
      const id = String(number).padStart(3, '0')
      batch.set(db.doc(`projects/${project.id}/items/${id}`), {
        kind: 'draft',
        title: `項目 ${id}`,
      })
    }
    await batch.commit()
    await page.goto(`/projects/${encodeURIComponent(ownerId)}/${project.number}`)
    await page.getByText('新增視圖', { exact: true }).click()
    await page.getByLabel('視圖名稱').fill('長表格')
    const layout = page.getByLabel('視圖版型')
    await layout.selectOption('roadmap')
    await expect(page.getByLabel('週期欄位')).toBeVisible()
    await expect(page.getByRole('button', { name: '建立路線圖視圖' })).toBeVisible()
    await layout.selectOption('table')
    await expect(page.getByLabel('週期欄位')).toHaveCount(0)
    await expect(page.getByLabel('視圖名稱')).toHaveValue('長表格')
    await page.getByRole('button', { name: '建立表格視圖' }).click()
    const savedView = page.getByRole('region', { name: '長表格', exact: true })
    await savedView.waitFor()
    const table = savedView.getByRole('table')
    await expect(table).toHaveAttribute('aria-rowcount', '76')
    const last = table.getByRole('link', { name: '項目 075' })
    await expect(last).toHaveCount(0)
    const scroll = savedView.getByRole('region', { name: '可捲動的專案項目' })
    await scroll.scrollIntoViewIfNeeded()
    await scroll.press('End')
    await expect(last).toBeInViewport()
    await expect(table.getByRole('row', { name: /項目 075/ })).toHaveAttribute(
      'aria-rowindex',
      '76',
    )
    await savedView.getByRole('button', { name: '顯示所有項目' }).click()
    await expect(table.getByRole('link')).toHaveCount(75)
  },
)

scopedTest(
  '個人可從側欄建立專案並在重新整理後查看',
  { tag: '@isolated' },
  async ({ page, actorScope, baseURL }) => {
    const title = '專案-' + crypto.randomUUID()
    const submissions: Array<string> = []
    page.on('request', (request) => {
      if (
        request.method() === 'POST' &&
        new URL(request.url()).pathname.startsWith('/_serverFn/') &&
        request.postData()?.includes(title)
      ) {
        submissions.push(request.postData() ?? '')
      }
    })
    await page.addInitScript((inputTitle) => {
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
          init.body.includes(inputTitle) &&
          response.ok
        ) {
          dropResponse = false
          await response.arrayBuffer()
          throw new TypeError('模擬建立成功後連線中斷')
        }
        return response
      }
    }, title)
    await openScopedPage(page, baseURL!, actorScope[0])
    const projects = page.getByRole('group', { name: '專案', exact: true })
    await projects.getByRole('button', { name: '建立專案' }).click()
    await page.getByRole('dialog').getByLabel('專案名稱').fill(title)
    await page.getByRole('dialog').getByRole('button', { name: '建立專案', exact: true }).click()
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
      '模擬建立成功後連線中斷',
    )
    await page.getByRole('dialog').getByRole('button', { name: '稍後確認' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await projects.getByRole('button', { name: '建立專案' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '確認建立結果' }).click()
    await expect(projects).toContainText(title)
    expect(submissions).toHaveLength(2)
    expect(submissions[1]).toBe(submissions[0])
    await page.reload()
    await expect(projects.getByRole('listitem').filter({ hasText: title })).toHaveCount(1)
  },
)

scopedTest(
  '空組織顯示 Projects，組織專案與個人清單分開',
  { tag: '@isolated' },
  async ({ page, request, actorScope, baseURL }) => {
    test.setTimeout(60_000)
    await openScopedPage(page, baseURL!, actorScope[0])
    await expect(page.getByRole('button', { name: /^切換帳戶，/ })).toBeVisible({ timeout: 15_000 })
    const organizationId = 'organization:' + crypto.randomUUID()
    const headers = { origin: new URL(page.url()).origin }
    const post = (path: string, data: object) =>
      page.request.post('/api/' + path, { headers, data })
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
    const projects = page.getByRole('group', { name: '專案', exact: true })
    await expect(projects).toContainText('尚無專案')
    await projects.getByRole('button', { name: '建立專案' }).click()
    const title = '組織專案-' + crypto.randomUUID()
    await page.getByRole('dialog').getByLabel('專案名稱').fill(title)
    await page.getByRole('dialog').getByRole('button', { name: '建立專案', exact: true }).click()
    await expect(projects).toContainText(title)
    await page.reload()
    await expect(projects).toContainText(title)
    const personal = await post('project/list-my-projects', {})
    expect(
      (await personal.json()).projects.map((project: { title: string }) => project.title),
    ).not.toContain(title)
    const login = await loginWithLine(request, headers.origin, actorScope[1].token)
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
    const id = (await (await post('project/list-my-projects', { organizationId })).json())
      .projects[0].id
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
    expect(await (await post('project/list-my-projects', { organizationId })).json()).toMatchObject(
      {
        projects: [{ id, title: renamed }],
      },
    )
    expect((await post('project/manage', { action: 'delete', organizationId, id })).status()).toBe(
      200,
    )
    expect(await (await post('project/list-my-projects', { organizationId })).json()).toMatchObject(
      {
        projects: [],
      },
    )
  },
)

scopedTest(
  '手機從側欄建立專案後可直接操作新專案',
  { tag: '@isolated' },
  async ({ page, actorScope, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const title = '手機專案-' + crypto.randomUUID()
    await openScopedPage(page, baseURL!, actorScope[0])
    await page.getByRole('button', { name: '切換側欄' }).click()
    await page.getByRole('button', { name: '建立專案', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '建立專案' })
    const bounds = await dialog.boundingBox()
    expect(bounds?.x).toBeGreaterThanOrEqual(0)
    expect((bounds?.x ?? 390) + (bounds?.width ?? 1)).toBeLessThanOrEqual(390)
    await dialog.getByLabel('專案名稱').fill(title)
    await dialog.getByRole('button', { name: '建立專案', exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('group', { name: '專案', exact: true })).toBeHidden()
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  },
)
