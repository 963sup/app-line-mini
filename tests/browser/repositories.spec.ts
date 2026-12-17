import {
  loginWithLine,
  openScopedPage,
  readAccountId,
  scopedTest,
} from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'

scopedTest(
  '組織 Owner 從側欄建立並在設定重新命名及刪除空程式庫',
  { tag: '@isolated' },
  async ({ page, request, baseURL, actorScope }) => {
    // This lifecycle covers multiple full page loads; each step keeps its normal assertion deadline.
    test.slow()
    await openScopedPage(page, baseURL!, actorScope[0])
    const workspace = page.getByRole('button', { name: /^切換帳戶，/ })
    await expect(workspace).toBeVisible()
    const headers = { origin: new URL(baseURL!).origin }
    const organizationId = 'organization:' + crypto.randomUUID()
    const organizationName = 'Repository 管理 ' + crypto.randomUUID()
    const organization = await page.request.post('/api/account/manage-owners', {
      headers,
      data: { action: 'create', accountId: organizationId, name: organizationName },
    })
    expect(organization.ok()).toBe(true)
    const member = await loginWithLine(request, headers.origin, actorScope[1].token)
    const membership = await page.request.post('/api/iam/change-owner-eligibility', {
      headers,
      data: {
        action: 'add-member',
        accountId: organizationId,
        expectedVersion: 1,
        userId: member,
      },
    })
    expect(membership.ok()).toBe(true)

    await page.goto('/?' + new URLSearchParams({ workspace: organizationId }))
    await expect(workspace).toHaveAccessibleName('切換帳戶，' + organizationName)
    const create = page.getByRole('button', { name: '建立程式庫', exact: true })
    await expect(page.getByLabel('程式庫名稱')).toHaveCount(0)
    await create.click()
    const dialog = page.getByRole('dialog', { name: '建立程式庫' })
    await expect(dialog).toContainText(organizationName)
    await expect(dialog.getByLabel('程式庫名稱')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(create).toBeFocused()
    await create.click()
    const name = 'sidebar-' + crypto.randomUUID()
    await dialog.getByLabel('程式庫名稱').fill(name)
    await dialog.getByRole('button', { name: '建立程式庫', exact: true }).click()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    const original = page.getByRole('link', { name, exact: true })
    await expect(original).toBeVisible()
    const listUrl = '/api/repository/?' + new URLSearchParams({ ownerId: organizationId })
    const listing = await page.request.get(listUrl)
    expect(listing.ok()).toBe(true)
    const { repositories } = await listing.json()
    expect(repositories).toEqual([{ id: expect.any(String), name }])
    const [{ id }] = repositories
    const memberWrite = (action: 'rename' | 'delete') =>
      request.post('/api/repository/manage', {
        headers,
        data: { action, organizationId, id, name: 'unauthorized' },
      })
    expect((await memberWrite('rename')).status()).toBe(403)
    expect((await memberWrite('delete')).status()).toBe(403)

    const title = 'Linked Project ' + crypto.randomUUID()
    const created = await page.request.post('/api/project/create-project', {
      headers,
      data: { organizationId, title, requestId: crypto.randomUUID() },
    })
    expect(created.ok()).toBe(true)
    await original.click()
    await page.getByRole('button', { name: '收藏 · 0' }).click()
    await expect(page.getByRole('button', { name: '關注', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: '取消收藏 · 1' })).toBeVisible()
    await page.getByRole('button', { name: '帳戶選單' }).click()
    await page.getByRole('menuitem', { name: '個人檔案' }).click()
    await page.getByRole('link', { name: '收藏', exact: true }).click()
    const starred = page.getByRole('region', { name: '已收藏的儲存庫' })
    await starred.getByRole('link', { name }).click()
    await page.getByRole('button', { name: '取消收藏 · 1' }).click()
    await expect(page.getByRole('button', { name: '收藏 · 0' })).toBeVisible()
    await page
      .getByRole('navigation', { name: '儲存庫', exact: true })
      .getByRole('link', { name: '專案' })
      .click()
    const links = page.getByRole('region', { name: '專案連結' })
    await links.getByText('Link a project', { exact: true }).click()
    await links.getByLabel('可連結的專案').selectOption({ label: title })
    await links.getByRole('button', { name: '連結專案' }).click()
    await expect(links.getByRole('link', { name: title })).toBeVisible()
    await page.reload()
    await links.getByRole('link', { name: title }).click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await page.getByRole('link', { name: '設定', exact: true }).click()
    const linkedRepositories = page.getByRole('region', { name: '連結的儲存庫' })
    const unlink = linkedRepositories.getByRole('button', { name: '解除連結 ' + name, exact: true })
    const link = linkedRepositories.getByRole('button', { name: '連結 ' + name, exact: true })
    await unlink.click()
    await expect(link).toBeEnabled()
    await page.reload()
    await link.click()
    await expect(unlink).toBeEnabled()
    await page.goBack()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await page.goBack()
    await links.getByRole('button', { name: '解除連結' }).click()
    await expect(links.getByText('尚無可見的專案連結。')).toBeVisible()
    await page.reload()
    await expect(
      links.getByLabel('可連結的專案').locator('option', { hasText: title }),
    ).toHaveCount(1)
    await page.getByRole('link', { name: '設定', exact: true }).click()
    await expect(page.getByRole('region', { name: '儲存庫設定' })).toBeVisible()
    await expect(page.getByRole('button', { name: '刪除儲存庫' })).toHaveCount(0)
    await expect(page.getByRole('switch', { name: '儲存庫可見性' })).toHaveCount(0)
    await page.getByRole('button', { name: '重新命名', exact: true }).click()
    const renamed = name + '-renamed'
    await page.getByLabel('新名稱').fill(renamed)
    await page.getByRole('button', { name: '儲存名稱', exact: true }).click()
    const updated = page.getByRole('link', { name: renamed, exact: true })
    await expect(updated).toBeVisible()
    await expect(original).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { name: renamed, exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: '儲存庫設定' })).toBeVisible()
    expect((await (await page.request.get(listUrl)).json()).repositories).toEqual([
      { id, name: renamed, governanceVersion: 1 },
    ])

    await page.getByRole('link', { name: '進階', exact: true }).click()
    await page.getByRole('button', { name: '封存儲存庫', exact: true }).click()
    await page.getByRole('button', { name: '確認封存' }).click()
    await expect(page.getByText('此 Repository 已封存，來源內容為唯讀。')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: '解除封存儲存庫' })).toBeVisible()
    await page.getByRole('link', { name: '一般', exact: true }).click()
    await expect(page.getByRole('button', { name: '重新命名' })).toBeDisabled()
    const issuesPath = `/api/repositories/${encodeURIComponent(organizationId)}/${id}/issues`
    const archivedWrite = await page.request.post(issuesPath, {
      headers,
      data: {
        title: 'Archive must reject writes',
        requestId: crypto.randomUUID(),
      },
    })
    expect(archivedWrite.status()).toBe(409)
    await page.getByRole('link', { name: '進階', exact: true }).click()
    await page.getByRole('button', { name: '解除封存儲存庫', exact: true }).click()
    await page.getByRole('button', { name: '確認解除封存' }).click()
    await expect(page.getByText('此 Repository 已封存，來源內容為唯讀。')).toBeHidden()
    await page.getByRole('link', { name: '一般', exact: true }).click()
    await expect(page.getByRole('button', { name: '重新命名' })).toBeEnabled()

    await page.getByRole('link', { name: '進階', exact: true }).click()
    const deleteButton = page.getByRole('button', { name: '刪除儲存庫', exact: true })
    await deleteButton.click()
    await page.getByRole('button', { name: '取消', exact: true }).click()
    await expect(updated).toBeVisible()
    await deleteButton.click()
    await page.getByRole('button', { name: '確認刪除', exact: true }).click()
    await expect(updated).toHaveCount(0)
    await expect(page).not.toHaveURL(/\/repositories\//)
    await expect(page.getByRole('button', { name: '建立程式庫', exact: true })).toBeEnabled()
    expect((await (await page.request.get(listUrl)).json()).repositories).toEqual([])
    expect((await page.request.get(issuesPath)).status()).toBe(404)
  },
)

scopedTest(
  '建立意圖回應遺失、改名、過期治理與刪除後重送',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    await openScopedPage(page, baseURL!, actorScope[0])
    const ownerId = await readAccountId(page.request, new URL(baseURL!).origin)
    const headers = { origin: new URL(baseURL!).origin }
    const name = 'creation-' + crypto.randomUUID()
    const intent = { ownerId, name, requestId: crypto.randomUUID() }
    const create = (data = intent) => page.request.post('/api/repository/', { headers, data })
    const [first, replay] = await Promise.all([create(), create()])
    expect(first.ok()).toBe(true)
    expect(replay.ok()).toBe(true)
    const original = await first.json()
    expect(await replay.json()).toEqual(original)
    const id = original.repository.id
    const manage = (action: string, expectedVersion: number, fields = {}) =>
      page.request.post('/api/repository/manage', {
        headers,
        data: { id, action, expectedVersion, ...fields },
      })
    expect((await create({ ...intent, name: name + '-different' })).status()).toBe(409)
    expect((await manage('rename', 0, { name: name + '-renamed' })).ok()).toBe(true)
    expect((await manage('set-description', 0, { description: 'stale' })).status()).toBe(409)
    expect((await create()).ok()).toBe(true)
    expect((await (await create()).json()).repository).toEqual({
      id,
      name: name + '-renamed',
    })
    const listing = await page.request.get('/api/repository/?' + new URLSearchParams({ ownerId }))
    expect(
      (await listing.json()).repositories.filter((row: { id: string }) => row.id === id),
    ).toEqual([{ id, name: name + '-renamed', governanceVersion: 1 }])
    expect((await manage('archive', 1)).ok()).toBe(true)
    expect((await manage('unarchive', 1)).status()).toBe(409)
    expect((await manage('unarchive', 2)).ok()).toBe(true)
    expect((await manage('delete', 3)).ok()).toBe(true)
    expect((await create()).status()).toBe(409)
    const fresh = await create({ ...intent, requestId: crypto.randomUUID() })
    expect(fresh.ok()).toBe(true)
    const freshId = (await fresh.json()).repository.id
    expect(freshId).not.toBe(id)
    expect(
      (
        await page.request.post('/api/repository/manage', {
          headers,
          data: { id: freshId, action: 'delete', expectedVersion: 0 },
        })
      ).ok(),
    ).toBe(true)
  },
)

scopedTest(
  'Firestore Listen 停滯時仍可建立程式庫並由具名查詢讀回',
  { tag: '@isolated' },
  async ({ page, actorScope, baseURL }) => {
    let resume: () => void
    const subscription = new Promise<void>((resolve) => {
      resume = resolve
    })
    await page.route(/google\.firestore\.v1\.Firestore\/Listen\/channel/, async (route) => {
      await subscription
      await route.continue()
    })
    await openScopedPage(page, baseURL!, actorScope[0])
    const create = page.getByRole('button', { name: '建立程式庫', exact: true })
    await create.click()
    const name = 'fallback-' + crypto.randomUUID()
    await page.getByLabel('程式庫名稱').fill(name)
    await page.getByRole('dialog').getByRole('button', { name: '建立程式庫', exact: true }).click()
    await expect(page.getByLabel('程式庫名稱')).toHaveCount(0)
    const sidebar = page.getByLabel('程式庫', { exact: true })
    try {
      await expect(sidebar.getByRole('link', { name, exact: true })).toBeVisible()
    } finally {
      resume!()
    }
    await expect(sidebar.getByRole('link', { name, exact: true })).toHaveCount(1)
  },
)

scopedTest(
  'Files 建立後可追加版本並從穩定位置回讀歷史',
  { tag: '@isolated' },
  async ({ page, actorScope, baseURL }) => {
    test.slow()
    const original = Buffer.from([0, 255, 17, 128])
    const title = 'Evidence-' + crypto.randomUUID()
    await openScopedPage(page, baseURL!, actorScope[0])
    const create = page.getByRole('button', { name: '建立程式庫', exact: true })
    await create.click()
    await page.getByLabel('程式庫名稱').fill(title)
    await page.getByRole('dialog').getByRole('button', { name: '建立程式庫', exact: true }).click()
    await page.getByRole('link', { name: title, exact: true }).click()
    await page.getByRole('link', { name: '內容', exact: true }).click()
    await expect(page).toHaveURL(/\/content\/documents$/)
    await expect(
      page.getByRole('navigation', { name: '儲存庫內容' }).getByRole('link', { name: '檔案' }),
    ).toBeVisible()
    await page
      .getByRole('navigation', { name: '儲存庫內容' })
      .getByRole('link', { name: '檔案', exact: true })
      .click()
    await page.getByRole('button', { name: '新增檔案', exact: true }).click()
    await page.getByLabel('檔案名稱').fill('版本驗收')
    await page.getByLabel('上傳檔案').setInputFiles({
      name: '原始內容.bin',
      mimeType: 'application/octet-stream',
      buffer: original,
    })
    await page.getByRole('button', { name: '建立檔案' }).click()
    await page.getByRole('link', { name: '版本驗收', exact: true }).click()
    await page.getByLabel('新版本檔案').setInputFiles({
      name: '修訂內容.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('修訂內容'),
    })
    await page.getByRole('button', { name: '追加版本' }).click()
    await expect(page.getByText('版本 2', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('link', { name: '下載 修訂內容.txt' })).toBeVisible()
    await page.getByText('版本 1', { exact: true }).click()
    await expect(page.getByRole('link', { name: '下載 原始內容.bin' })).toBeVisible()
    const url = await page.getByRole('link', { name: '下載 原始內容.bin' }).getAttribute('href')
    const downloaded = await page.request.get(url!)
    expect(downloaded.status()).toBe(200)
    expect(await downloaded.body()).toEqual(original)
    const current = new URL(page.url())
    const revision = new URL(url!, current).searchParams.get('revisionId')
    expect(revision).toBeTruthy()
    await page.getByRole('link', { name: '此版連結' }).last().click()
    await expect(page).toHaveURL(current.origin + current.pathname + '#' + revision)
    await page.reload()
    await expect(page.getByRole('link', { name: '下載 原始內容.bin' })).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(current.href)
    const legacy = current.pathname.replace('/content/files/', '/files/') + '#' + revision
    await page.goto(legacy)
    await expect(page).toHaveURL(current.origin + current.pathname + '#' + revision)
    await expect(page.getByRole('link', { name: '下載 原始內容.bin' })).toBeVisible()
    await page.setViewportSize({ width: 390, height: 850 })
    const back = page.getByRole('link', { name: '返回檔案清單' })
    await expect(back).toBeVisible()
    await expect(page.getByRole('navigation', { name: '檔案清單', exact: true })).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await back.focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/content\/files$/)
    await expect(page.getByRole('link', { name: '版本驗收', exact: true })).toBeVisible()
  },
)

scopedTest('Issue 關係、固定版次證據及工序模板', async ({ page, actorScope, baseURL }) => {
  test.slow()
  const name = 'Issues-' + crypto.randomUUID()
  await openScopedPage(page, baseURL!, actorScope[0])
  await page.getByRole('button', { name: '建立程式庫', exact: true }).click()
  await page.getByLabel('程式庫名稱').fill(name)
  await page.getByRole('dialog').getByRole('button', { name: '建立程式庫', exact: true }).click()
  await page.getByRole('link', { name, exact: true }).click()
  await page.getByRole('link', { name: '內容', exact: true }).click()
  const [, , ownerSegment, repositorySegment] = new URL(page.url()).pathname.split('/')
  const issuesPath = `/api/repositories/${ownerSegment}/${repositorySegment}/issues`
  const created = await page.request.post(issuesPath, {
    headers: { origin: new URL(page.url()).origin },
    data: { title: '交付工作', requestId: crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  await page
    .getByRole('navigation', { name: '儲存庫內容' })
    .getByRole('link', { name: '檔案', exact: true })
    .click()
  await page.getByRole('button', { name: '新增檔案', exact: true }).click()
  await page.getByLabel('檔案名稱').fill('簽署文件')
  await page
    .getByLabel('上傳檔案')
    .setInputFiles({ name: '已簽署.txt', mimeType: 'text/plain', buffer: Buffer.from('已簽署') })
  await page.getByRole('button', { name: '建立檔案' }).click()
  await page.getByRole('link', { name: '簽署文件' }).click()
  await page
    .getByLabel('新版本檔案')
    .setInputFiles({ name: '新修訂.txt', mimeType: 'text/plain', buffer: Buffer.from('新修訂') })
  await page.getByRole('button', { name: '追加版本' }).click()
  await expect(page.getByText('版本 2', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '合約', exact: true })).toHaveCount(0)
  await page.goto(`/repositories/${ownerSegment}/${repositorySegment}/issues/1`)
  await expect(page).toHaveURL(/issues\/1$/)
  const second = await page.request.post(issuesPath, {
    headers: { origin: new URL(page.url()).origin },
    data: { title: '驗證工作', requestId: crypto.randomUUID() },
  })
  expect(second.ok()).toBe(true)
  const graph = page.getByRole('region', { name: 'Issue 關係' })
  await graph.getByLabel('同庫編號或 Issue 網址').fill('2')
  await graph.getByRole('button', { name: '連結 Issue' }).click()
  await expect(graph.getByRole('link', { name: '#2 驗證工作' })).toBeVisible()
  await page.reload()
  await graph.getByRole('link', { name: '#2 驗證工作' }).click()
  await expect(graph.getByRole('link', { name: '#1 交付工作' })).toBeVisible()
  await page.goBack()
  expect(
    (
      await page.request.post(issuesPath, {
        headers: { origin: new URL(page.url()).origin },
        data: { title: '新父項', requestId: crypto.randomUUID() },
      })
    ).ok(),
  ).toBe(true)
  await graph.getByLabel('新父議題編號或網址').fill('3')
  await graph.getByRole('button', { name: '移動子議題' }).click()
  await expect(graph.getByText('尚無可見工作關係。')).toBeVisible()
  const issueUrl = page.url()
  await page.goto(issueUrl.replace(/issues\/1$/, 'issues/3'))
  await expect(graph.getByRole('link', { name: '#2 驗證工作' })).toBeVisible()
  await graph.getByLabel('新父議題編號或網址').fill('1')
  await graph.getByRole('button', { name: '移動子議題' }).click()
  await expect(graph.getByText('尚無可見工作關係。')).toBeVisible()
  await page.goBack()
  await graph.getByRole('button', { name: '解除關係' }).click()
  await expect(graph.getByText('尚無可見工作關係。')).toBeVisible()
  const evidence = page.getByRole('region', { name: 'Issue 證據' })
  await evidence.getByLabel('證據檔案').selectOption({ label: '簽署文件' })
  await evidence.getByLabel('證據版本').selectOption({ label: '版本 1' })
  await evidence.getByRole('button', { name: '引用版本' }).click()
  const revision = evidence.getByRole('link', { name: '簽署文件 · 版本 1' })
  await expect(revision).toBeVisible()
  await page.reload()
  await revision.click()
  await expect(page.getByRole('link', { name: '下載 已簽署.txt' })).toBeVisible()
  await page.goBack()
  await evidence.getByRole('button', { name: '解除引用' }).click()
  await expect(evidence.getByText('尚無證據引用。')).toBeVisible()
  await page.goto('/templates')
  await expect(page.getByRole('heading', { name: '工序模板' })).toBeVisible()
  const templateName = '交付-' + crypto.randomUUID()
  const saveTemplate = page.getByRole('button', { name: '儲存模板' })
  const templateTitles = page.getByLabel('工序名稱')
  await expect(saveTemplate).toBeHidden()
  await page.getByRole('button', { name: '新增模板' }).click()
  await expect(page.getByLabel('模板名稱')).toBeFocused()
  await page.getByRole('button', { name: '從文件辨識' }).click()
  await expect(page.getByLabel('工序文件')).toBeVisible()
  await page.getByRole('button', { name: '從文件辨識' }).click()
  await expect(page.getByLabel('工序文件')).toBeHidden()
  await saveTemplate.click()
  await expect(page.getByText('請輸入模板名稱。')).toBeVisible()
  await page.getByLabel('模板名稱').fill(templateName)
  await templateTitles.fill('安排出貨\n\n' + '字'.repeat(513))
  await saveTemplate.click()
  await expect(templateTitles).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('第 3 行超過 512 字元。')).toBeVisible()
  await templateTitles.fill(' 安排出貨 \n\n現場安裝')
  await expect(page.getByText(/已輸入 2 \/ 50 道工序/)).toBeVisible()
  await saveTemplate.click()
  await expect(page.getByText('模板已儲存。', { exact: true })).toBeVisible()
  await expect(saveTemplate).toBeHidden()
  await expect(page.getByRole('button', { name: `${templateName} 2 道工序` })).toBeVisible()
})

scopedTest(
  '儲存庫所有主分頁共用選取樣式，並可在桌面及窄畫面切換',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.slow()
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, baseURL!, actorScope[0])
    await expect(page.getByRole('button', { name: '帳戶選單' })).toBeVisible()
    const ownerId = await readAccountId(page.request, origin)
    const created = await page.request.post('/api/repository/', {
      headers: { origin },
      data: { ownerId, name: 'Tabs-' + crypto.randomUUID() },
    })
    expect(created.ok()).toBe(true)
    const { id } = (await created.json()).repository
    await page.goto('/repositories/' + encodeURIComponent(ownerId) + '/' + id)
    const tabs = page.getByRole('navigation', { name: '儲存庫', exact: true })
    const names = [
      '內容',
      '議題',
      '合併請求',
      '討論',
      '自動化',
      '專案',
      '知識庫',
      '洞察',
      '安全',
      '設定',
    ]
    await expect(tabs.getByRole('link')).toHaveText(names)
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 850 })
      for (const name of names) {
        const link = tabs.getByRole('link', { name, exact: true })
        await link.click()
        await expect(tabs.locator('[aria-current="page"]')).toHaveText([name])
        await expect(link).toHaveCSS('font-weight', '600')
        await expect(link).toHaveCSS('line-height', '20px')
        const headings: Record<string, string> = {
          內容: '文件',
          洞察: '活動',
          安全: '總覽',
          設定: '簡介',
        }
        const heading = headings[name] ?? name
        await expect(
          page.getByRole('heading', {
            name: heading,
            exact: true,
            ...(name === '合併請求' ? { level: 2 } : {}),
          }),
        ).toBeVisible()
        if (name === '安全') {
          const security = page.getByRole('navigation', { name: '儲存庫安全' })
          await expect(security.getByRole('link')).toHaveText([
            '總覽',
            '偵測結果',
            '安全政策',
            '安全公告',
          ])
          await expect(page.getByRole('heading', { name: '安全政策 · 未建立' })).toBeVisible()
          await expect(page.getByRole('heading', { name: /尚未串接/ })).toHaveCount(5)
          await expect(
            page.getByRole('heading', { name: '漏洞通報 · 尚未串接', exact: true }),
          ).toBeVisible()
          await expect(
            page.getByRole('heading', { name: '資訊掃描 · 尚未串接', exact: true }),
          ).toBeVisible()
          await page.getByRole('link', { name: '查看偵測結果' }).click()
          await expect(security.locator('[aria-current="page"]')).toHaveText(['偵測結果'])
          await expect(page.getByRole('heading', { name: /尚未串接/ })).toHaveCount(3)
          await expect(
            page.getByRole('heading', { name: '資訊掃描 · 尚未串接', exact: true }),
          ).toBeVisible()
          await expect(tabs.locator('[aria-current="page"]')).toHaveText(['安全'])
          await page.goBack()
          await expect(security.locator('[aria-current="page"]')).toHaveText(['總覽'])
          await page.getByRole('link', { name: '查看安全公告' }).click()
          await expect(page.getByText(/此處尚未提供安全公告/)).toBeVisible()
          await expect(page.getByRole('heading', { name: /尚未串接/ })).toHaveCount(2)
          await expect(
            page.getByRole('heading', { name: '漏洞通報 · 尚未串接', exact: true }),
          ).toBeVisible()
        }
        if (name === '內容') {
          const content = page.getByRole('navigation', { name: '儲存庫內容' })
          await expect(content.getByRole('link')).toHaveText(['檔案', '文件'])
          await content.getByRole('link', { name: '檔案', exact: true }).click()
          await expect(page.getByRole('heading', { name: '檔案', exact: true })).toBeVisible()
          await expect(tabs.locator('[aria-current="page"]')).toHaveText(['內容'])
        }
        const navFitsViewport = await tabs.evaluate((nav) => {
          const { left, right } = nav.getBoundingClientRect()
          return left >= 0 && right <= window.innerWidth
        })
        expect(navFitsViewport).toBe(true)
      }
    }
  },
)

scopedTest(
  'Actions 由 Repository 頁籤進入並可直接重新載入',
  async ({ page, actorScope, baseURL }) => {
    expect((await page.request.get('/api/internal/retry-repository-events')).status()).toBe(401)
    const name = 'Actions-' + crypto.randomUUID()
    await openScopedPage(page, baseURL!, actorScope[0])
    await page.getByRole('button', { name: '建立程式庫', exact: true }).click()
    await page.getByLabel('程式庫名稱').fill(name)
    await page.getByRole('dialog').getByRole('button', { name: '建立程式庫', exact: true }).click()
    await page.getByRole('link', { name, exact: true }).click()
    const actions = page
      .getByRole('navigation', { name: '儲存庫' })
      .getByRole('link', { name: '自動化', exact: true })
    await actions.click()
    await expect(page).toHaveURL(/\/actions$/)
    await expect(page.getByRole('heading', { name: '自動化', exact: true })).toBeVisible()
    await page.reload()
    await expect(actions).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { name: '自動化', exact: true })).toBeVisible()
    await expect(page.getByText('尚無執行紀錄')).toBeVisible()
    const repositoryId = decodeURIComponent(new URL(page.url()).pathname.split('/')[3])
    const ownerSegment = new URL(page.url()).pathname.split('/')[2]
    const runsPath = (owner: string) =>
      '/api/repositories/' + owner + '/' + repositoryId + '/actions/runs'
    expect((await page.request.get(runsPath(ownerSegment))).status()).toBe(200)
    expect((await page.request.get(runsPath('other-owner'))).status()).toBe(404)
    expect((await page.request.get(runsPath(ownerSegment) + '/' + '0'.repeat(64))).status()).toBe(
      404,
    )
    const issuesPath = `/api/repositories/${ownerSegment}/${repositoryId}/issues`
    const headers = { origin: new URL(page.url()).origin }
    const created = await page.request.post(issuesPath, {
      headers,
      data: { title: '驗收成就', requestId: crypto.randomUUID() },
    })
    expect(created.status()).toBe(201)
    const { issue } = await created.json()
    await page.getByRole('button', { name: '關注', exact: true }).click()
    await page.getByRole('menuitemradio', { name: /All supported activity/ }).click()
    await expect(page.getByRole('button', { name: '關注中', exact: true })).toBeVisible()
    const contributors = await page.evaluate(
      async ({ ownerId, repositoryId: inputRepositoryId }) => {
        const root = '/src/routes/functions/repository/contribution/'
        const { readContributors } = await import(root + 'read-contributions.functions.ts')
        return Promise.all([
          readContributors({ data: { ownerId: 'another-owner', repositoryId: inputRepositoryId } }),
          readContributors({ data: { ownerId, repositoryId: inputRepositoryId } }),
        ])
      },
      { ownerId: decodeURIComponent(ownerSegment), repositoryId },
    )
    expect(contributors).toEqual([
      { status: 'not-found' },
      { status: 'ok', contributors: [{ uid: expect.any(String), count: 1 }] },
    ])
    const close = () =>
      page.request.patch(issuesPath + '/' + issue.number, {
        headers,
        data: { state: 'closed', state_reason: 'completed', expectedVersion: 1 },
      })
    expect((await close()).ok()).toBe(true)
    expect((await close()).status()).toBe(409)
    await page.reload()
    await page.getByRole('button', { name: '關注中', exact: true }).click()
    await expect(
      page.getByRole('menuitemradio', { name: /All supported activity/ }),
    ).toHaveAttribute('aria-checked', 'true')
    await expect(
      page.getByRole('menu').getByText('Issue #' + issue.number, { exact: true }),
    ).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: '關注中', exact: true })).toBeFocused()
    const actionNav = page.getByRole('navigation', { name: '儲存庫自動化', exact: true })
    await expect(actionNav.getByRole('link')).toHaveText(['所有工作流程', '快照清冊', '打卡紀錄'])
    await actionNav.getByRole('link', { name: '打卡紀錄' }).click()
    await expect(page.getByRole('heading', { name: '打卡紀錄', exact: true })).toBeVisible()
    await expect(actions).toHaveAttribute('aria-current', 'page')
    await expect(actionNav.locator('[aria-current="page"]')).toHaveText(['打卡紀錄'])
    await page.goBack()
    await expect(actionNav.locator('[aria-current="page"]')).toHaveText(['所有工作流程'])
    await expect(page.getByText('尚無執行紀錄')).toBeVisible()
    await page.getByRole('link', { name: '洞察', exact: true }).click()
    await expect(page.getByRole('heading', { name: '活動', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: '最近關閉活動' })).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Issue #' + issue.number, exact: true }),
    ).toBeVisible()
    const insights = page.getByRole('navigation', { name: '儲存庫洞察' })
    await expect(insights.getByRole('link')).toHaveText([
      '活動',
      '貢獻者',
      '社群',
      '社群規範',
      '流量',
      '提交',
      '變更頻率',
      '依賴關係',
      '關係網路',
      '衍生儲存庫清單',
      '自動化使用量',
      '自動化效能',
    ])
    await insights.getByRole('link', { name: '自動化使用量', exact: true }).click()
    await expect(page.getByText(/最近 7 天觸發的業務工作流程執行紀錄/)).toBeVisible()
    await expect(page.getByRole('heading', { name: '內部工作流程使用量' })).toBeVisible()
    for (const section of await insights.getByRole('link').allTextContents()) {
      if (section === '活動' || section === '自動化使用量') continue
      const link = insights.getByRole('link', { name: section, exact: true })
      await link.click()
      await expect(link).toHaveAttribute('aria-current', 'page')
      if (section === '社群') {
        await expect(page.getByRole('heading', { name: '社群洞察', exact: true })).toBeVisible()
        for (const metric of ['貢獻活動', '討論頁瀏覽量', '每日討論貢獻者', '新增討論貢獻者']) {
          await expect(page.getByRole('heading', { name: metric, exact: true })).toBeVisible()
        }
        await expect(
          page
            .getByRole('article', { name: '討論頁瀏覽量', exact: true })
            .locator('[data-insight-chart]'),
        ).toBeVisible()
        continue
      }
      await expect(page.getByRole('heading', { name: section, exact: true })).toBeVisible()
      if (section === '貢獻者')
        await expect(
          page
            .getByRole('listitem')
            .filter({ hasText: / · [1-9]\d* 個 Issue/ })
            .first(),
        ).toBeVisible()
      else if (['提交', '變更頻率', '關係網路', '衍生儲存庫清單'].includes(section)) {
        await expect(
          page.getByText(section === '衍生儲存庫清單' ? '尚無可讀衍生庫。' : '尚無提交。', {
            exact: false,
          }),
        ).toBeVisible()
        await expect(page.getByRole('link', { name: '開啟版本工作區' })).toBeVisible()
      } else if (section === '社群規範')
        await expect(page.getByRole('link', { name: '管理版本化文件' })).toBeVisible()
      else if (section === '流量')
        for (const currentName of ['瀏覽量', '每日不重複訪客']) {
          await expect(page.getByRole('heading', { name: currentName, exact: true })).toBeVisible()
        }
      else if (section === '依賴關係')
        await expect(page.getByRole('heading', { name: /^依賴的議題 ·/ })).toBeVisible()
      else if (section === '自動化效能')
        await expect(page.getByRole('heading', { name: '內部工作流程效能' })).toBeVisible()
    }
    await insights.getByRole('link', { name: '流量', exact: true }).click()
    await page.reload()
    await expect(page.getByRole('heading', { name: '流量', exact: true })).toBeVisible()
    for (const currentName of ['瀏覽量', '每日不重複訪客']) {
      await expect(page.getByRole('heading', { name: currentName, exact: true })).toBeVisible()
    }
    await page.getByRole('button', { name: '合併比較' }).click()
    await expect(page.getByRole('button', { name: '每日不重複訪客' })).toBeVisible()
    await expect(insights.getByRole('link', { name: '流量', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await page.getByRole('link', { name: '洞察', exact: true }).click()

    await expect(page.getByText('1 次關閉', { exact: true })).toBeVisible()
    await expect(
      page
        .getByRole('article', { name: '每日 Issue 新增與關閉次數' })
        .locator('[data-insight-chart]'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: '期間新增議題', exact: true })).toBeVisible()
    await page.getByText(/期間新增議題 · [1-9]/).click()
    await expect(page.getByRole('link', { name: 'Issue #1', exact: true }).first()).toBeVisible()
    await page.getByText(/期間新增議題 · [1-9]/).click()
    const chartDays = page.getByRole('slider', { name: '圖表顯示天數' })
    await chartDays.press('Home')
    await expect(chartDays).toHaveValue('1')
    await chartDays.press('ArrowRight')
    await expect(chartDays).toHaveValue('2')
    await expect(page.getByText('1 次關閉', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: '近 30 天' }).click()
    await expect(page).toHaveURL(/pulse.*days=30/)
    await page.reload()
    await expect(page.getByText('1 次關閉', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Issue #1', exact: true }).click()
    await expect(page).toHaveURL(/issues\/1$/)
    await page.goto('/')
    await page.getByRole('button', { name: '帳戶選單' }).click()
    await page.getByRole('menuitem', { name: '個人檔案' }).click()
    await expect(page.getByText(/首次完成 Issue/)).toBeVisible()
  },
)

scopedTest(
  'Wiki 頁面經正式入口建立、修訂、重開舊版本',
  { tag: '@isolated' },
  async ({ page, actorScope, baseURL }) => {
    const name = 'wiki-' + crypto.randomUUID()
    await openScopedPage(page, baseURL!, actorScope[0])
    await page.getByRole('button', { name: '建立程式庫', exact: true }).click()
    await page.getByLabel('程式庫名稱').fill(name)
    await page.getByRole('dialog').getByRole('button', { name: '建立程式庫', exact: true }).click()
    await page.getByRole('link', { name, exact: true }).click()
    await page
      .getByRole('navigation', { name: '儲存庫', exact: true })
      .getByRole('link', { name: '知識庫', exact: true })
      .click()
    await page.getByLabel('Wiki 路徑').fill('Guide')
    await page
      .getByLabel('頁面內容')
      .fill('## 第一版\n\n```ts\nconst greeting = "<strong>hello</strong>"\n```')
    await page.getByRole('button', { name: 'Markdown 預覽' }).click()
    await expect(
      page.getByRole('article', { name: 'Markdown 預覽' }).getByRole('heading', { name: '第一版' }),
    ).toBeVisible()
    const previewCode = page.getByRole('article', { name: 'Markdown 預覽' }).locator('pre code')
    await expect(previewCode.locator('.th-keyword')).toHaveText('const')
    await expect(previewCode).toContainText('<strong>hello</strong>')
    await expect(previewCode.locator('strong')).toHaveCount(0)
    await page.getByRole('button', { name: '建立 Wiki 頁面' }).click()
    await page.getByRole('link', { name: 'guide', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'guide', exact: true })).toBeVisible()
    await page.getByLabel('頁面內容').fill('第二版')
    await page.getByRole('button', { name: '儲存 Wiki 修訂' }).click()
    await page.getByRole('link', { name: '上一版本' }).click()
    await page.reload()
    const historyUrl = page.url()
    const content = page.getByRole('article', { name: 'Wiki 內容' })
    await expect(content.getByRole('heading', { name: '第一版' })).toBeVisible()
    await expect(page.getByRole('button', { name: '儲存 Wiki 修訂' })).toHaveCount(0)
    await page.getByRole('link', { name: '最新版本' }).click()
    await expect(content).toHaveText('第二版')
    await page.getByLabel('新 Wiki 路徑').fill('manual')
    await page.getByRole('button', { name: '變更 Wiki 路徑' }).click()
    await expect(page.getByRole('heading', { name: 'manual', exact: true })).toBeVisible()
    await page.goto(historyUrl)
    await expect(content.getByRole('heading', { name: '第一版' })).toBeVisible()
    await page.getByRole('link', { name: '最新版本' }).click()
    await expect(page).toHaveURL(/wiki\/manual$/)
    await expect(content).toHaveText('第二版')
  },
)

scopedTest(
  '討論分類、獨立編號、留言、答案與標籤從同庫重讀',
  async ({ page, actorScope, baseURL }) => {
    // 此旅程跨越專案、討論與 Issue 並重載資料，沿用相鄰多步驟案例的總時限。
    test.slow()
    const name = 'discuss-' + crypto.randomUUID()
    await openScopedPage(page, baseURL!, actorScope[0])
    await page.getByRole('button', { name: '建立程式庫', exact: true }).click()
    await page.getByLabel('程式庫名稱').fill(name)
    await page.getByRole('dialog').getByRole('button', { name: '建立程式庫', exact: true }).click()
    await page.getByRole('link', { name, exact: true }).click()
    const tabs = page.getByRole('navigation', { name: '儲存庫', exact: true })
    const projects = tabs.getByRole('link', { name: '專案', exact: true })
    const tools = page.getByRole('navigation', { name: '儲存庫專案工具' })
    await expect(tabs.getByRole('link', { name: /^(標籤|里程碑)$/ })).toHaveCount(0)
    await projects.click()
    await expect(tools.getByRole('link')).toHaveText(['視圖', '專案', '里程碑', '標籤'])
    await tools.getByRole('link', { name: '視圖' }).click()
    await expect(page).toHaveURL(/\/views$/)
    await expect(page.getByRole('heading', { name: '視圖', exact: true, level: 2 })).toBeVisible()
    await expect(projects).toHaveAttribute('aria-current', 'page')
    await tools.getByRole('link', { name: '里程碑' }).click()
    await expect(page).toHaveURL(/\/milestones$/)
    await page.reload()
    await expect(projects).toHaveAttribute('aria-current', 'page')
    await tools.getByRole('link', { name: '標籤' }).click()
    await expect(page).toHaveURL(/\/labels$/)
    await page.getByRole('button', { name: '新增標籤' }).click()
    await page.getByLabel('標籤名稱').fill('問答')
    await page.getByRole('button', { name: '儲存標籤' }).click()
    await expect(page.getByRole('button', { name: '編輯 問答' })).toBeVisible()
    await page.getByRole('link', { name: '討論', exact: true }).click()
    await page.getByText('New category', { exact: true }).click()
    await page.getByLabel('分類名稱').fill('使用問題')
    await page.getByLabel('討論形式').selectOption('question')
    await page.getByRole('button', { name: '建立分類' }).click()
    const categories = page.getByRole('navigation', { name: '討論分類' })
    await categories.getByRole('button', { name: '使用問題' }).click()
    await expect(page).toHaveURL(/category=/)
    await page.reload()
    await expect(categories.getByRole('button', { name: '使用問題' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    await page.getByText('New discussion', { exact: true }).click()
    await page.getByLabel('討論標題').fill('設定問題')
    await page.getByLabel('討論內容').fill('如何設定？')
    await page.getByRole('button', { name: '發起討論' }).click()
    await expect(page.getByRole('link', { name: '#1 設定問題' })).toBeVisible()
    await page.getByText('New discussion', { exact: true }).click()
    await page.getByLabel('討論標題').fill('另一個問題')
    await page.getByLabel('討論內容').fill('另一個討論內容')
    await page.getByRole('button', { name: '發起討論' }).click()
    const latest = page.getByRole('link', { name: /^#[12] / })
    await expect(latest).toHaveText(['#2 另一個問題', '#1 設定問題'])
    await page.getByRole('link', { name: '#1 設定問題' }).click()
    await page.getByLabel('留言內容').fill('從設定頁開始。')
    const mentionForm = page.getByLabel('留言內容').locator('xpath=ancestor::form')
    await mentionForm.getByRole('button', { name: '提及使用者' }).click()
    const mentionDialog = page.getByRole('dialog', { name: '提及使用者' })
    await mentionDialog.getByLabel('帳戶名稱').fill('Local developer')
    await mentionDialog.getByRole('button', { name: '搜尋', exact: true }).click()
    await mentionDialog
      .getByRole('button', { name: 'Local developer', exact: true })
      .first()
      .click()
    await expect(mentionDialog).toHaveCount(0)
    await expect(page.getByLabel('留言內容')).toHaveValue(/^從設定頁開始。 @\{[^}]+\}$/)
    await page.getByRole('button', { name: '新增留言' }).click()
    await page.getByRole('button', { name: '採納答案', exact: true }).click()
    await expect(page.getByText('已採納的答案')).toBeVisible()
    // 回覆在父留言下重讀；子留言不提供下一層回覆操作。
    const thread = page.getByRole('list', { name: '討論留言', exact: true })
    await thread.getByRole('button', { name: '回覆留言' }).click()
    await page.getByLabel('回覆內容').fill('**補充設定步驟。**')
    const replyForm = page.getByLabel('回覆內容').locator('xpath=ancestor::form')
    await replyForm.getByRole('button', { name: 'Markdown 預覽' }).click()
    await expect(
      replyForm.getByRole('article', { name: 'Markdown 預覽' }).locator('strong'),
    ).toHaveText('補充設定步驟。')
    await page.getByRole('button', { name: '送出回覆' }).click()
    const replies = thread.getByRole('list', { name: '留言回覆' })
    await expect(
      replies.getByRole('article', { name: '討論留言本文' }).locator('strong'),
    ).toHaveText('補充設定步驟。')
    await replies.getByRole('button', { name: '👍 讚 0', exact: true }).click()
    await expect(replies.getByRole('button', { name: '👍 讚 1', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.reload()
    await expect(replies.getByRole('button', { name: '👍 讚 1', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await replies.getByRole('button', { name: '👍 讚 1', exact: true }).click()
    await expect(replies.getByRole('button', { name: '👍 讚 0', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await replies.getByText('編輯／刪除討論留言', { exact: true }).click()
    await replies.getByLabel('編輯討論留言內容').fill('更新補充設定步驟。')
    await replies.getByRole('button', { name: '儲存討論留言' }).click()
    await expect(replies.getByText('更新補充設定步驟。', { exact: true })).toBeVisible()
    await page.reload()
    await expect(replies.getByText('更新補充設定步驟。', { exact: true })).toBeVisible()
    await expect(replies.getByText('已編輯', { exact: true })).toBeVisible()
    await replies.getByRole('button', { name: '編輯歷史', exact: true }).click()
    await expect(
      replies.getByRole('article', { name: '版本 1 本文' }).locator('strong'),
    ).toHaveText('補充設定步驟。')
    await replies.getByRole('button', { name: '編輯歷史', exact: true }).click()
    await replies.getByText('編輯／刪除討論留言', { exact: true }).click()
    await replies.getByRole('button', { name: '確認刪除討論留言' }).click()
    await expect(replies.getByText('留言已刪除', { exact: true })).toBeVisible()
    await page.reload()
    await expect(replies.getByText('留言已刪除', { exact: true })).toBeVisible()
    await expect(replies.getByText('更新補充設定步驟。', { exact: true })).toHaveCount(0)
    await expect(replies.getByRole('button', { name: '編輯歷史', exact: true })).toHaveCount(0)
    await expect(replies.locator('time')).toHaveCount(1)
    await expect(replies.getByRole('button', { name: '回覆留言' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: '前往採納答案' })).toBeVisible()
    await page.getByRole('link', { name: '討論', exact: true }).click()
    await expect(latest).toHaveText(['#1 設定問題', '#2 另一個問題'])
    const discussionSearch = page.getByLabel('搜尋討論')
    await discussionSearch.fill('#1')
    await page
      .locator('form')
      .filter({ has: discussionSearch })
      .getByRole('button', { name: '搜尋', exact: true })
      .click()
    await expect(page.getByRole('link', { name: '#2 另一個問題' })).toHaveCount(0)
    await page.getByRole('link', { name: '#1 設定問題' }).click()
    const tags = page.getByRole('region', { name: '討論標籤' })
    await tags.getByRole('button', { name: '指派 問答' }).click()
    await expect(tags.getByRole('button', { name: '解除 問答' })).toBeVisible()
    await page.getByRole('button', { name: '關閉討論' }).click()
    await expect(page.getByRole('button', { name: '重開討論' })).toBeVisible()
    await page.getByRole('link', { name: '討論', exact: true }).click()
    await expect(page.getByRole('link', { name: '#1 設定問題' })).toHaveCount(0)
    await page.getByRole('combobox', { name: '狀態', exact: true }).selectOption('closed')
    await page.reload()
    await expect(page.getByRole('combobox', { name: '狀態', exact: true })).toHaveValue('closed')
    await page.getByRole('link', { name: '#1 設定問題' }).click()
    await expect(page.getByText('已採納的答案')).toBeVisible()
    await expect(tags.getByRole('button', { name: '解除 問答' })).toBeVisible()
    await expect(page.getByLabel('留言內容')).toHaveCount(0)
    await page.getByRole('button', { name: '從討論建立 Issue' }).click()
    await page.getByRole('link', { name: /查看 Issue #/ }).click()
    await expect(page.getByRole('heading', { name: /設定問題/ })).toBeVisible()
    await expect(page.getByText('如何設定？', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: '解除 問答' })).toBeVisible()
    await page.getByLabel('Issue 留言內容').fill('**開始追蹤**')
    const issueForm = page.getByLabel('Issue 留言內容').locator('xpath=ancestor::form')
    await issueForm.getByRole('button', { name: 'Markdown 預覽' }).click()
    await expect(
      issueForm.getByRole('article', { name: 'Markdown 預覽' }).locator('strong'),
    ).toHaveText('開始追蹤')
    await page.getByRole('button', { name: '新增 Issue 留言' }).click()
    const timeline = page.getByRole('list', { name: 'Issue 時間軸' })
    await expect(timeline.getByText('開始追蹤', { exact: true })).toBeVisible()
    await page.reload()
    await expect(timeline.getByText('開始追蹤', { exact: true })).toBeVisible()
    await expect(timeline.locator('time')).toHaveCount(1)
    await expect(timeline.getByText(/作者：/)).toHaveCount(1)
    await expect(timeline.getByRole('list')).toHaveCount(0)
    await timeline.getByRole('button', { name: '👍 讚 0', exact: true }).click()
    await expect(timeline.getByRole('button', { name: '👍 讚 1', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.reload()
    await timeline.getByRole('button', { name: '👍 讚 1', exact: true }).click()
    await expect(timeline.getByRole('button', { name: '👍 讚 0', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await timeline.getByText('編輯／刪除 Issue 留言', { exact: true }).click()
    await timeline.getByLabel('編輯 Issue 留言內容').fill('更新追蹤')
    await timeline.getByRole('button', { name: '儲存 Issue 留言' }).click()
    await expect(timeline.getByText('更新追蹤', { exact: true })).toBeVisible()
    await page.reload()
    await expect(timeline.getByText('更新追蹤', { exact: true })).toBeVisible()
    await timeline.getByRole('button', { name: '編輯歷史', exact: true }).click()
    await expect(
      timeline.getByRole('article', { name: '版本 1 本文' }).locator('strong'),
    ).toHaveText('開始追蹤')
    await timeline.getByRole('button', { name: '編輯歷史', exact: true }).click()
    await timeline.getByText('編輯／刪除 Issue 留言', { exact: true }).click()
    await timeline.getByRole('button', { name: '確認刪除 Issue 留言' }).click()
    await expect(timeline.getByText('留言已刪除', { exact: true })).toBeVisible()
    await page.reload()
    await expect(timeline.getByText('留言已刪除', { exact: true })).toBeVisible()
    await expect(timeline.getByText('更新追蹤', { exact: true })).toHaveCount(0)
    await expect(timeline.getByRole('button', { name: '編輯歷史', exact: true })).toHaveCount(0)
    const issueTags = page.getByRole('region', { name: 'Issue 標籤' })
    await issueTags.getByRole('button', { name: '解除 問答' }).click()
    await expect(timeline.getByText('移除標籤 · 問答', { exact: true })).toBeVisible()
    await issueTags.getByRole('button', { name: '指派 問答' }).click()
    await expect(timeline.getByText('新增標籤 · 問答', { exact: true })).toBeVisible()
    await page.reload()
    await expect(timeline.getByText('移除標籤 · 問答', { exact: true })).toBeVisible()
    await expect(timeline.getByText('新增標籤 · 問答', { exact: true })).toBeVisible()
  },
)

test('所有者公開與撤銷兩種容器，移轉儲存庫後舊網址不再揭露標題', async ({
  page,
  request,
  browser,
  baseURL,
}) => {
  test.slow()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: '建立程式庫', exact: true })).toBeVisible()
  const subject = await readAccountId(page.request, new URL(baseURL!).origin)
  const headers = { origin: new URL(baseURL!).origin }
  const owner = 'organization:' + crypto.randomUUID()
  expect(
    (
      await page.request.post('/api/account/manage-owners', {
        headers,
        data: { action: 'create', accountId: owner, name: '移轉 ' + crypto.randomUUID() },
      })
    ).ok(),
  ).toBe(true)
  const repoTitle = 'repo-' + crypto.randomUUID(),
    projectTitle = 'project-' + crypto.randomUUID()
  const repo = await page.request.post('/api/repository/', {
    headers,
    data: { ownerId: owner, name: repoTitle },
  })
  const project = await page.request.post('/api/project/create-project', {
    headers,
    data: { organizationId: owner, title: projectTitle, requestId: crypto.randomUUID() },
  })
  expect(repo.ok()).toBe(true)
  expect(project.ok()).toBe(true)
  const id = (await repo.json()).repository.id,
    number = (await project.json()).project.number
  const guest = await browser.newContext({ baseURL })
  try {
    const reader = await guest.newPage()
    for (const [kind, resource, url, params, title] of [
      [
        '專案',
        'project',
        '/projects/' + owner + '/' + number,
        new URLSearchParams({ ownerId: owner, number: String(number) }),
        projectTitle,
      ],
      [
        '儲存庫',
        'repository',
        '/repositories/' + owner + '/' + id,
        new URLSearchParams({ ownerId: owner, id }),
        repoTitle,
      ],
    ] as const) {
      const endpoint = '/api/' + resource + '/read-public-container?' + params
      const read = async () => {
        const response = await request.get(endpoint)
        const body = await response.json()
        expect(response.status()).toBe(body.status === 'ok' ? 200 : 404)
        return body
      }
      const invalid = await request.get(endpoint.split('?')[0])
      expect(invalid.status()).toBe(400)
      expect(await invalid.json()).toEqual({ status: 'invalid' })
      expect(await read()).toEqual({ status: 'not-found' })
      await page.goto(url + '/settings' + (resource === 'project' ? '' : '?panel=access'))
      const visibility = page.getByRole('switch', {
        name: resource === 'project' ? '公開 Project 摘要' : '儲存庫可見性',
        exact: true,
      })
      await visibility.click()
      await expect(visibility).toBeChecked()
      expect(await read()).toEqual({ status: 'ok', container: { title } })
      await reader.goto(url)
      // 訪客頁冷啟動先解析匿名工作階段，公開標題與導覽應在該身分就緒後檢查。
      await reader.getByRole('button', { name: '使用 LINE 登入', exact: true }).waitFor()
      await expect(reader.getByRole('heading', { name: title })).toBeVisible()
      await expect(reader.getByRole('navigation', { name: kind, exact: true })).toHaveCount(0)
      await visibility.click()
      await expect(visibility).not.toBeChecked()
      expect(await read()).toEqual({ status: 'not-found' })
      await reader.reload()
      await expect(
        reader.getByRole('button', { name: '使用 LINE 登入', exact: true }),
      ).toBeVisible()
      await expect(reader.getByRole('heading', { name: title })).toHaveCount(0)
    }
    await page.getByRole('link', { name: '進階', exact: true }).click()
    await page.getByRole('button', { name: '移轉儲存庫', exact: true }).click()
    await page.getByLabel('移轉到哪個帳戶或組織？').selectOption(subject)
    await page.getByRole('button', { name: '確認移轉' }).click()
    await expect(page).toHaveURL(new RegExp('/' + subject + '/' + id + '/settings$'))
    await page.reload()
    await expect(page.getByRole('heading', { name: repoTitle })).toBeVisible()
    await page.goto('/repositories/' + owner + '/' + id)
    await expect(page.getByText('找不到可存取的 Repository。')).toBeVisible()
  } finally {
    await guest.close()
  }
})

scopedTest(
  '帳戶 Projects 清單可建立、搜尋並切換開啟與關閉',
  { tag: '@isolated' },
  async ({ page, actorScope, baseURL }) => {
    await openScopedPage(page, baseURL!, actorScope[0])
    await page.getByRole('link', { name: '專案', exact: true }).click()
    const title = 'Owner list ' + crypto.randomUUID()
    await page.getByRole('button', { name: 'New project' }).click()
    await page.getByLabel('專案名稱').fill(title)
    await page.getByRole('dialog').getByRole('button', { name: '建立專案', exact: true }).click()
    const list = page.getByRole('region', { name: 'Project list' })
    await expect(list.getByRole('link', { name: title })).toBeVisible()
    await page.getByLabel('Filter projects').fill('is:open ' + title)
    await list.getByRole('button', { name: /Closed/ }).click()
    await expect(list.getByText('沒有符合條件的專案。')).toBeVisible()
    await list.getByRole('button', { name: /Open/ }).click()
    await page.getByLabel('Sort projects').selectOption('name')
    await list.getByRole('link', { name: title }).click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
  },
)

scopedTest(
  '組織庫設定依角色限制分頁並保存協作者的描述與地址',
  async ({ page, request, baseURL, actorScope }) => {
    const origin = new URL(baseURL!).origin
    const headers = { origin }
    test.slow()
    await loginWithLine(request, origin, actorScope[1].token)
    const ownerId = 'organization:' + crypto.randomUUID()
    const organization = await request.post('/api/account/manage-owners', {
      headers,
      data: { action: 'create', accountId: ownerId, name: 'Settings ' + crypto.randomUUID() },
    })
    expect(organization.ok()).toBe(true)
    await openScopedPage(page, origin, actorScope[0])
    const uid = actorScope[0].accountId
    const created = await request.post('/api/repository/', {
      headers,
      data: { ownerId, name: 'Settings-' + crypto.randomUUID() },
    })
    expect(created.ok()).toBe(true)
    const repositoryId = (await created.json()).repository.id
    async function grant(role: 'maintain' | 'admin', version: number) {
      const response = await request.post('/api/repository/manage-access', {
        headers,
        data: { action: 'set-role', ownerId, repositoryId, uid, role, version },
      })
      expect(response.ok()).toBe(true)
    }
    await grant('maintain', 0)
    const path = '/repositories/' + ownerId + '/' + repositoryId + '/settings'
    await page.goto(path + '?panel=advanced')
    const nav = page.getByRole('navigation', { name: '儲存庫設定' })
    await expect(nav.getByRole('link')).toHaveText(['一般', '圍籬', '地址'])
    await expect(page.getByText('目前沒有管理此 Repository 的權限。')).toBeVisible()
    await expect(page.getByRole('button', { name: '刪除儲存庫' })).toHaveCount(0)
    await nav.getByRole('link', { name: '一般' }).click()
    await page.getByRole('button', { name: '新增簡介' }).click()
    await expect(page.getByRole('button', { name: '重新命名' })).toHaveCount(0)
    await page.getByRole('textbox', { name: '簡介' }).fill('合作說明')
    await page.getByRole('button', { name: '儲存簡介' }).click()
    await expect(page.getByRole('button', { name: '編輯簡介' })).toBeVisible()
    await page.reload()
    await expect(page.getByText('合作說明', { exact: true }).first()).toBeVisible()
    await nav.getByRole('link', { name: '地址' }).click()
    await page.getByRole('button', { name: '新增地址' }).click()
    await page.getByRole('textbox', { name: '儲存庫地址' }).fill('台北')
    await page.getByRole('button', { name: '儲存地址' }).click()
    await expect(page.getByRole('button', { name: '編輯地址' })).toBeVisible()
    await grant('admin', 1)
    await page.reload()
    await expect(nav.getByRole('link')).toHaveText(['一般', '權限', '圍籬', '地址'])
    await expect(page.getByText('台北', { exact: true })).toBeVisible()
    await nav.getByRole('link', { name: '權限', exact: true }).click()
    await expect(page.getByRole('region', { name: '權限', exact: true })).toBeVisible()
    await expect(page.getByRole('switch', { name: '儲存庫可見性' })).toHaveCount(0)
  },
)

scopedTest(
  '安全政策沿用預設分支文件，重新載入後可從安全與洞察讀回',
  async ({ page, baseURL, actorScope }) => {
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    const ownerId = actorScope[0].accountId
    const created = await page.request.post('/api/repository/', {
      headers: { origin },
      data: { ownerId, name: 'policy-' + crypto.randomUUID() },
    })
    expect(created.ok()).toBe(true)
    const { id } = (await created.json()).repository
    const root = '/repositories/' + encodeURIComponent(ownerId) + '/' + id
    await page.goto(root + '/security')
    await page.getByRole('link', { name: '設定安全政策' }).click()
    await expect(page.getByText('預設分支尚無安全政策。')).toBeVisible()
    await page.getByRole('link', { name: '管理版本化文件' }).click()
    await page.getByRole('button', { name: '結構化資料' }).click()
    const dialog = page.getByRole('dialog', { name: 'Commit data' })
    await dialog.getByLabel('Data document ID').fill('SECURITY.md')
    await dialog.getByLabel('Data content').fill('Contact maintainers privately.')
    await dialog.getByLabel('Commit message').fill('Add policy')
    await dialog.getByRole('button', { name: 'Commit & push' }).click()
    await expect(dialog).toBeHidden()
    await page.getByRole('link', { name: '安全', exact: true }).click()
    await expect(page.getByRole('heading', { name: '安全政策 · 已存在' })).toBeVisible()
    await page.getByRole('link', { name: '查看安全政策' }).click()
    await expect(page).toHaveURL(origin + root + '/security?panel=policy')
    await page.reload()
    await expect(page.getByRole('article')).toContainText('Contact maintainers privately.')
    await page.getByRole('link', { name: '洞察', exact: true }).click()
    await page.getByRole('link', { name: '社群規範', exact: true }).click()
    await expect(page.getByRole('listitem').filter({ hasText: '安全政策' })).toContainText('已存在')
  },
)
