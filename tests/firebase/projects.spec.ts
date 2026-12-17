import { expect, test } from '@playwright/test'
import { mockToken } from '../../mocks/config/mock-values.ts'

const emulatorProject = 'demo-app-line-mini'

test('從工作區登入、建立個人專案，回到前景與重載後讀回儲存庫變更', async ({
  page,
  browser,
  baseURL,
}) => {
  const login = page.getByRole('button', { name: '使用 LINE 登入', exact: true })
  await page.goto('/')
  await login.click()
  const projects = page.getByRole('group', { name: '專案', exact: true })
  const title = 'Firestore 專案 ' + crypto.randomUUID()
  await projects.getByRole('button', { name: '建立專案' }).click()
  await page.getByRole('dialog').getByLabel('專案名稱').fill(title)
  await page.getByRole('dialog').getByRole('button', { name: '建立專案', exact: true }).click()
  await expect(projects.getByText(title, { exact: true })).toBeVisible()

  const headers = { origin: new URL(baseURL!).origin }
  const own = await page.request.post('/api/account/read-account', { headers, data: {} })
  expect(own.ok()).toBe(true)
  const { account } = await own.json()
  const repoName = 'firestore-' + crypto.randomUUID()
  const created = await page.request.post('/api/repository/', {
    headers,
    data: { ownerId: account.id, name: repoName },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const repositories = page.getByLabel('程式庫', { exact: true })
  // API writes bypass the page's command lifecycle. Foregrounding requests an authorized reread.
  const returnToForeground = () =>
    page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await returnToForeground()
  await expect(repositories.getByText(repoName, { exact: true })).toBeVisible()
  const renamed = repoName + '-renamed'
  const change = (data: object) =>
    page.request.post('/api/repository/manage', {
      headers,
      data: { id: repository.id, ...data },
    })
  expect((await change({ action: 'rename', name: renamed })).ok()).toBe(true)
  await returnToForeground()
  await expect(repositories.getByText(renamed, { exact: true })).toBeVisible()
  await expect(repositories.getByText(repoName, { exact: true })).toHaveCount(0)
  await page.reload()
  await expect(projects.getByText(title, { exact: true })).toBeVisible()
  await expect(repositories.getByText(renamed, { exact: true })).toBeVisible()
  expect((await change({ action: 'delete' })).ok()).toBe(true)
  await returnToForeground()
  await expect(repositories.getByText(renamed, { exact: true })).toHaveCount(0)
  await expect(repositories.getByRole('alert')).toHaveCount(0)

  const second = await browser.newPage()
  try {
    await second.goto(baseURL!)
    await second.getByLabel('本機模擬的 LINE 使用者').selectOption({ label: 'Local owner' })
    await second.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
    await expect(second.getByRole('button', { name: /^切換帳戶，/ })).toBeVisible()
    await expect(second.getByText(title, { exact: true })).toHaveCount(0)
    expect((await second.request.get('/api/repository/?ownerId=' + account.id)).status()).toBe(403)
  } finally {
    await second.close()
  }
})

test('Firestore 與 Storage Rules 拒絕匿名及登入使用者直接存取受限資源', async ({
  request,
  baseURL,
}) => {
  const exchange = await request.post('/api/firebase-token', {
    headers: { origin: new URL(baseURL!).origin },
    data: { idToken: mockToken },
  })
  expect(exchange.ok()).toBe(true)
  const { customToken } = await exchange.json()
  const login = await request.post(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-local-key`,
    { data: { token: customToken, returnSecureToken: true } },
  )
  expect(login.ok()).toBe(true)
  const { idToken } = await login.json()
  const base = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${emulatorProject}/databases/(default)/documents`
  const credentials: Array<Record<string, string>> = [{}, { Authorization: 'Bearer ' + idToken }]
  const objects = `http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}/v0/b/${emulatorProject}.appspot.com/o`
  for (const headers of credentials) {
    expect((await request.get(objects, { headers })).status()).toBe(403)
    const upload = await request.post(objects, {
      params: { name: 'rules-check/' + crypto.randomUUID(), uploadType: 'media' },
      headers: { ...headers, 'content-type': 'application/octet-stream' },
      data: Buffer.from('rules-check'),
    })
    expect(upload.status()).toBe(403)
    // 群組文字及解析結果只經目前政策和授權的 Operation 讀寫。
    for (const collection of ['projects', 'lineConversations']) {
      const url = base + '/' + collection
      expect((await request.get(url, { headers })).status()).toBe(403)
      expect(
        (
          await request.post(url, {
            headers,
            data: { fields: { title: { stringValue: '直接寫入' } } },
          })
        ).status(),
      ).toBe(403)
    }
  }
})

test('工作區即時撤權並清除畫面，正式入口同時拒絕舊操作', async ({ page, browser, baseURL }) => {
  const origin = new URL(baseURL!).origin
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: '切換帳戶，Local developer' })).toBeVisible()

  const member = await browser.newPage()
  try {
    await member.goto(baseURL!)
    await member.getByLabel('本機模擬的 LINE 使用者').selectOption({ label: 'Local owner' })
    await member.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
    const switcher = member.getByRole('button', { name: /^切換帳戶，/ })
    await expect(switcher).toHaveAccessibleName('切換帳戶，Local owner')
    const headers = { origin }
    const accountResult = await member.request.post('/api/account/read-account', {
      headers,
      data: {},
    })
    expect(accountResult.ok()).toBe(true)
    const { account } = await accountResult.json()
    const accountId = 'organization:' + crypto.randomUUID()
    const name = '授權工作區 ' + crypto.randomUUID()
    const post = (path: string, data: object) =>
      page.request.post('/api/' + path, { headers, data })
    expect((await post('account/manage-owners', { action: 'create', accountId, name })).ok()).toBe(
      true,
    )
    const project = '組織 Project ' + crypto.randomUUID()
    expect(
      (
        await post('project/create-project', {
          organizationId: accountId,
          title: project,
          requestId: crypto.randomUUID(),
        })
      ).ok(),
    ).toBe(true)
    const membership = (action: string, expectedVersion: number) =>
      post('iam/change-owner-eligibility', {
        action,
        expectedVersion,
        accountId,
        userId: account.id,
      })
    await switcher.click()
    expect((await membership('add-member', 1)).ok()).toBe(true)
    await member.getByRole('button', { name: name + ' 組織帳戶' }).click()
    await expect(
      member.getByRole('group', { name: '專案', exact: true }).getByText(project, { exact: true }),
    ).toBeVisible()
    await expect(switcher).toHaveAccessibleName('切換帳戶，' + name)
    expect((await membership('remove-member', 2)).ok()).toBe(true)
    await expect(switcher).toHaveAccessibleName('切換帳戶，Local owner')
    await expect(member.getByText(project, { exact: true })).toHaveCount(0)
    const blocked = await member.request.post('/api/project/list-my-projects', {
      headers,
      data: { organizationId: accountId },
    })
    expect(blocked.status()).toBe(403)
    await switcher.click()
    expect((await membership('add-member', 3)).ok()).toBe(true)
    await member.getByRole('button', { name: name + ' 組織帳戶' }).click()
    await expect(switcher).toHaveAccessibleName('切換帳戶，' + name)
    await expect(
      member.getByRole('group', { name: '專案', exact: true }).getByText(project, { exact: true }),
    ).toBeVisible()
  } finally {
    await member.close()
  }
})
