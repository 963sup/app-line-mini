import { expect, test } from '@playwright/test'
import {
  loginThroughWorkspace,
  openScopedPage,
  readAccountId,
  scopeBrowserContext,
  scopedTest,
} from '../support/browser-firebase.ts'

scopedTest(
  '組織 Owner 的簽到與簽退受地址圍籬限制，停用後成員可無定位打卡',
  async ({ page, browser, baseURL, actorScope, scope }) => {
    test.setTimeout(60_000)
    const origin = new URL(baseURL!).origin
    const headers = { origin }
    await page.context().grantPermissions(['geolocation'], { origin })
    await page.context().setGeolocation({ latitude: 25.033, longitude: 121.5654, accuracy: 12 })
    await openScopedPage(page, origin, actorScope[0])
    const ownerId = 'organization:' + crypto.randomUUID()
    expect(
      (
        await page.request.post('/api/account/manage-owners', {
          headers,
          data: { action: 'create', accountId: ownerId, name: '活動驗收' },
        })
      ).ok(),
    ).toBe(true)
    const repo = await page.request.post('/api/repository/', {
      headers,
      data: { ownerId, name: 'activity-' + crypto.randomUUID() },
    })
    expect(repo.ok()).toBe(true)
    const { repository } = await repo.json()
    const repositoryPath = '/repositories/' + encodeURIComponent(ownerId) + '/' + repository.id
    await page.goto(repositoryPath + '/settings?panel=address')
    await page.getByRole('button', { name: '新增地址' }).click()
    await page.getByRole('textbox', { name: '儲存庫地址' }).fill('臺北市信義區市府路 1 號')
    await page.getByLabel('位置座標（緯度、經度）').fill('25.033, 121.5654')
    await page.getByRole('button', { name: '儲存地址' }).click()
    await expect(page.getByRole('button', { name: '編輯地址' })).toBeVisible()
    await page.getByRole('link', { name: '圍籬', exact: true }).click()
    await page.getByRole('button', { name: '編輯圍籬' }).click()
    await page.getByRole('checkbox', { name: '啟用打卡圍籬' }).check()
    await page.getByRole('button', { name: '儲存圍籬' }).click()
    await expect(page.getByText('打卡半徑 500 公尺')).toBeVisible()
    await page.goto(repositoryPath)
    const checkInControls = page.getByRole('group', { name: '簽到簽退' })
    const checkIn = checkInControls.getByRole('button', { name: '簽到', exact: true })
    const checkOut = checkInControls.getByRole('button', { name: '簽退', exact: true })
    await expect(checkOut).toBeDisabled()
    await page.context().setGeolocation(null)
    await checkIn.click()
    await expect(page.getByRole('alert')).toContainText('請允許定位')
    await expect(checkOut).toBeDisabled()
    await page.context().setGeolocation({ latitude: 25.0375, longitude: 121.5654, accuracy: 20 })
    await checkIn.click()
    await expect(page.getByRole('alert')).toContainText('定位精度不足')
    await expect(checkOut).toBeDisabled()
    await page.context().setGeolocation({ latitude: 25.033, longitude: 121.5654, accuracy: 12 })
    await checkIn.click()
    await expect(checkOut).toBeEnabled()
    await expect(checkIn).toBeDisabled()
    const second = await page.request.post('/api/repository/', {
      headers,
      data: { ownerId, name: 'activity-' + crypto.randomUUID() },
    })
    expect(second.ok()).toBe(true)
    const { repository: secondRepository } = await second.json()
    await page.goto('/repositories/' + encodeURIComponent(ownerId) + '/' + secondRepository.id)
    await expect(page.getByText('你已在其他儲存庫簽到，請先完成原有簽退。')).toBeVisible()
    await expect(checkIn).toBeDisabled()
    await expect(checkOut).toBeDisabled()
    await page.goto(repositoryPath)
    await page.getByRole('link', { name: '自動化', exact: true }).click()
    await page
      .getByRole('navigation', { name: '儲存庫自動化' })
      .getByRole('link', { name: '打卡紀錄', exact: true })
      .click()
    await expect(page).toHaveURL(/\/actions\/activity$/)
    await page.reload()
    await expect(page.getByText('未簽退', { exact: true })).toBeVisible()
    await expect(page.getByText(/25.033000, 121.565400/)).toBeVisible()
    await page.goto(repositoryPath + '/settings?panel=advanced')
    await page.getByRole('button', { name: '封存儲存庫', exact: true }).click()
    await page.getByRole('button', { name: '確認封存' }).click()
    await expect(page.getByText('此 Repository 已封存，來源內容為唯讀。')).toBeVisible()
    await page.goto(repositoryPath + '/insights/activity')
    await expect(page).toHaveURL(/\/actions\/activity$/)
    await expect(checkIn).toBeDisabled()
    await expect(checkOut).toBeDisabled()
    await expect(page.getByText('未簽退', { exact: true })).toBeVisible()
    await page.goto(repositoryPath + '/settings?panel=advanced')
    await page.getByRole('button', { name: '解除封存儲存庫', exact: true }).click()
    await page.getByRole('button', { name: '確認解除封存' }).click()
    await expect(checkOut).toBeEnabled()
    await page.goto(repositoryPath + '/actions/activity')
    await expect(page.getByText('未簽退', { exact: true })).toBeVisible()
    await page.context().setGeolocation({ latitude: 25.04, longitude: 121.56, accuracy: 8 })
    await checkOut.click()
    await expect(page.getByRole('alert')).toContainText('你目前在打卡範圍外')
    await expect(page.getByText('未簽退', { exact: true })).toBeVisible()
    await page.context().setGeolocation({ latitude: 25.034, longitude: 121.5654, accuracy: 8 })
    await checkOut.click()
    await expect(checkIn).toBeEnabled()
    await expect(checkOut).toBeDisabled()
    await expect(page.getByRole('row').nth(1)).toContainText('25.034000, 121.565400')
    await page.goto(repositoryPath + '/settings?panel=geofence')
    await page.getByRole('button', { name: '編輯圍籬' }).click()
    await page.getByRole('checkbox', { name: '啟用打卡圍籬' }).uncheck()
    await page.getByRole('button', { name: '儲存圍籬' }).click()
    await expect(page.getByText('未限制打卡範圍', { exact: true })).toBeVisible()
    await page.goto(repositoryPath + '/activity')
    await expect(page).toHaveURL(/\/actions\/activity$/)
    const memberContext = await browser.newContext()
    await scopeBrowserContext(memberContext, origin, scope)
    try {
      const memberPage = await memberContext.newPage()
      await loginThroughWorkspace(memberPage, origin, 'Local owner')
      const memberId = await readAccountId(memberPage.request, origin)
      const membership = await page.request.post('/api/iam/change-owner-eligibility', {
        headers,
        data: { action: 'add-member', accountId: ownerId, expectedVersion: 1, userId: memberId },
      })
      expect(membership.ok()).toBe(true)
      await memberPage.goto(origin + repositoryPath + '/actions/activity')
      await expect(memberPage.getByText('我的活動紀錄')).toBeVisible()
      await expect(memberPage.getByText('尚無活動紀錄。')).toBeVisible()
      await memberPage.getByRole('button', { name: '簽到', exact: true }).click()
      await expect(memberPage.getByRole('button', { name: '簽退', exact: true })).toBeEnabled()
      await expect(memberPage.getByText('未取得位置', { exact: true })).toBeVisible()
      await page.getByLabel('成員 ID').fill(memberId)
      await page.getByRole('button', { name: '篩選紀錄' }).click()
      await expect(page.getByRole('row').nth(1)).toContainText(memberId)
      await expect(page.getByRole('row')).toHaveCount(2)
      await page.getByText('活動日曆與參與者', { exact: true }).click()
      await expect(page.getByText('參與者（1）', { exact: false })).toContainText(memberId)
      await expect(page.getByText(/ · 1 次簽到/)).toBeVisible()
      await memberPage.getByRole('button', { name: '簽退', exact: true }).click()
      await expect(memberPage.getByRole('button', { name: '簽到', exact: true })).toBeEnabled()
    } finally {
      await memberContext.close()
    }
  },
)

scopedTest(
  '個人庫、Fork 與組織庫在名稱旁打卡，個人場次可重讀且不進入組織審核',
  async ({ page, baseURL, actorScope }) => {
    test.slow()
    const origin = new URL(baseURL!).origin
    const headers = { origin }
    const subject = actorScope[0].accountId
    await openScopedPage(page, origin, actorScope[0])
    const ownerId = 'organization:' + crypto.randomUUID()
    expect(
      (
        await page.request.post('/api/account/manage-owners', {
          headers,
          data: { action: 'create', accountId: ownerId, name: '打卡組織' },
        })
      ).ok(),
    ).toBe(true)
    async function create(inputOwnerId: string, name: string) {
      const response = await page.request.post('/api/repository/', {
        headers,
        data: { ownerId: inputOwnerId, name },
      })
      expect(response.ok()).toBe(true)
      const { repository } = await response.json()
      return '/repositories/' + encodeURIComponent(inputOwnerId) + '/' + repository.id
    }
    const personal = await create(subject, '個人打卡範圍驗收')
    const organization = await create(ownerId, '組織打卡範圍驗收')
    const checkInControls = page.getByRole('group', { name: '簽到簽退' })
    const checkIn = checkInControls.getByRole('button', { name: '簽到', exact: true })
    const checkOut = checkInControls.getByRole('button', { name: '簽退', exact: true })
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 850 })
      for (const [path, name] of [
        [organization, '組織打卡範圍驗收'],
        [personal, '個人打卡範圍驗收'],
      ] as const) {
        await page.goto(path)
        const title = page.getByRole('heading', { name, exact: true })
        await expect(title).toBeVisible()
        await expect(checkIn).toBeEnabled()
        // Lazy header actions can resize the title column between two browser calls.
        // Measure the heading and its following controls in the same layout pass.
        const [heading, buttons] = await title.or(checkInControls).evaluateAll((nodes) =>
          nodes.map((node) => {
            const { x, y, width: boxWidth, height } = node.getBoundingClientRect()
            return { x, y, width: boxWidth, height }
          }),
        )
        expect(buttons.x).toBeGreaterThanOrEqual(heading.x + heading.width - 1)
        expect(buttons.x + buttons.width).toBeLessThanOrEqual(width)
        expect(
          Math.abs(heading.y + heading.height / 2 - buttons.y - buttons.height / 2),
        ).toBeLessThan(3)
      }
    }
    await checkIn.click()
    await expect(checkOut).toBeEnabled()
    await page
      .getByRole('navigation', { name: '儲存庫', exact: true })
      .getByRole('link', { name: '自動化', exact: true })
      .click()
    await page
      .getByRole('navigation', { name: '儲存庫自動化' })
      .getByRole('link', { name: '打卡紀錄', exact: true })
      .click()
    await expect(page.getByText('未簽退', { exact: true })).toBeVisible()
    await page.reload()
    await checkOut.click()
    await expect(checkIn).toBeEnabled()
    await page.goto(personal + '/activity')
    await expect(page).toHaveURL(/\/actions\/activity$/)
    await expect(page.getByRole('row')).toHaveCount(2)
    await expect(page.getByText('未簽退', { exact: true })).toHaveCount(0)
    await expect(page.getByText('我的簽退審核進度')).toHaveCount(0)
    const write = async (data: object) => {
      const response = await page.request.post('/api' + personal + '/version-control', {
        headers,
        data: { ...data, subject, requestId: crypto.randomUUID(), branch: 'main' },
      })
      expect(response.ok()).toBe(true)
      return response.json()
    }
    const base = await write({
      action: 'push',
      expectedHeadCommitId: null,
      resourceId: 'sample',
      message: 'initial',
      content: 'base',
    })
    const fork = await write({
      action: 'fork',
      expectedHeadCommitId: base.commitId,
      name: '個人衍生庫',
    })
    expect(fork.status).toBe('ok')
    await page.goto(
      '/repositories/' + encodeURIComponent(subject) + '/' + fork.repositoryId + '/actions',
    )
    await expect(page.getByRole('heading', { name: '個人衍生庫', exact: true })).toBeVisible()
    await expect(checkInControls).toHaveCount(1)
    await checkIn.click()
    await expect(checkOut).toBeEnabled()
    await page.reload()
    await checkOut.click()
    await expect(checkIn).toBeEnabled()
    const personalId = personal.split('/').at(-1)
    const inspect = await page.request.post('/api/line/group-notifications', {
      headers,
      data: { action: 'inspect', resource: { kind: 'Repository', id: personalId } },
    })
    expect(inspect.ok()).toBe(true)
    expect((await inspect.json()).available).not.toContain('check-in-out')
  },
)

scopedTest(
  'Actions 簽退後由另一位 Owner 審核，使用者重讀已入帳 Points',
  async ({ page, browser, baseURL, actorScope, scope }) => {
    test.setTimeout(180_000)
    const origin = new URL(baseURL!).origin
    const organization = 'organization:' + crypto.randomUUID()
    const enterprise = 'enterprise:' + crypto.randomUUID()
    const member = actorScope[1]
    await openScopedPage(page, origin, actorScope[0])
    async function post(path: string, data: object) {
      const response = await page.request.post(path, { headers: { origin }, data })
      expect(response.ok(), path).toBe(true)
      return response
    }
    await post('/api/account/manage-owners', {
      action: 'create',
      accountId: organization,
      name: '活動組織',
    })
    await post('/api/iam/change-owner-eligibility', {
      action: 'add-member',
      accountId: organization,
      expectedVersion: 1,
      userId: member.accountId,
    })
    await post('/api/account/manage-owners', {
      action: 'create',
      accountId: enterprise,
      organizationId: organization,
      name: '活動企業',
    })
    const { repository } = await (
      await post('/api/repository/', {
        ownerId: organization,
        name: 'checkout-' + crypto.randomUUID(),
      })
    ).json()
    const visit = (path: string) =>
      page.goto(path + '?' + new URLSearchParams({ workspace: enterprise }))
    await visit('/points')
    await page.getByLabel('計畫名稱').fill('活動積分')
    await page.getByRole('button', { name: '建立積分計畫', exact: true }).click()
    await expect(page.getByText('活動積分 · 可用積分')).toBeVisible()
    async function operation(path: string, label: string, org = '', repo = '') {
      await visit('/finance/' + path)
      const region = page.getByRole('region', { name: 'Points 財務範圍' })
      await region.getByLabel('企業 ID', { exact: true }).fill(enterprise)
      await region.getByLabel('組織 ID（企業根預算留空）').fill(org)
      if (repo) await region.getByLabel('儲存庫 ID（組織預算留空）').fill(repo)
      await region.getByRole('button', { name: '使用此財務範圍' }).click()
      await region
        .getByRole('group', { name: path === 'budget' ? '預算具名操作' : '財務具名操作' })
        .getByRole('button', { name: label, exact: true })
        .click()
      return region.getByRole('region', { name: label, exact: true })
    }
    for (const [label, org, repo] of [
      ['建立企業預算', '', ''],
      ['撥配額度', organization, ''],
      ['撥配額度', organization, repository.id],
    ] as const) {
      const form = await operation('budget', label, org, repo)
      await form.getByLabel('Points 數量').fill('80')
      await form.getByRole('button', { name: label, exact: true }).click()
      await expect(form.getByText(/操作已完成/)).toBeVisible()
    }
    const rate = await operation('budget', '設定簽退費率', organization, repository.id)
    await rate.getByLabel('每段分鐘數').fill('30')
    await rate.getByLabel('每滿一段的 Points').fill('12')
    await rate.getByRole('button', { name: '設定簽退費率' }).click()
    await expect(rate.getByText('每滿 30 分鐘 12 P · v2', { exact: true })).toBeVisible()
    await rate.getByText('最近 10 筆費率異動').click()
    await expect(
      rate.getByRole('listitem').filter({ hasText: '每滿 30 分鐘 12 P · v2' }),
    ).toHaveCount(1)
    const context = await browser.newContext()
    try {
      await scopeBrowserContext(context, origin, scope)
      const user = await context.newPage()
      const scripts = new Set<string>()
      user.on('request', (request) => {
        if (request.resourceType() === 'script')
          scripts.add(new URL(request.url()).pathname.split('/').at(-1)!)
      })
      await openScopedPage(user, origin, member)
      await user.goto(
        origin + '/repositories/' + encodeURIComponent(organization) + '/' + repository.id,
      )
      await user.getByRole('link', { name: '自動化', exact: true }).click()
      await expect(user).toHaveURL(/\/actions\/?$/)
      await expect(user.getByRole('button', { name: '簽到', exact: true })).toHaveAttribute(
        'data-operation-id',
        'repository.activity.checkIn',
      )
      await expect(user.getByRole('button', { name: '簽退', exact: true })).toHaveAttribute(
        'data-operation-id',
        'repository.activity.checkOut',
      )
      await user.getByRole('button', { name: '簽到', exact: true }).click()
      await expect(user.getByRole('button', { name: '簽退', exact: true })).toBeEnabled()
      await user.reload()
      await expect(user.getByText(/^已簽到 · /)).toBeVisible()
      await user.getByRole('button', { name: '簽退', exact: true }).click()
      await expect(user.getByRole('button', { name: '簽到', exact: true })).toBeEnabled()
      await expect(user.getByText(/待審.*建議 0 P/).first()).toBeVisible()
      const activity =
        origin +
        '/repositories/' +
        encodeURIComponent(organization) +
        '/' +
        repository.id +
        '/actions/activity'
      await user.goto(activity)
      await expect(user.getByText('我的簽退審核進度')).toBeVisible()
      await expect(user.getByText(/· 待審/)).toBeVisible()
      expect(scripts.has('checkout-updates.tsx')).toBe(true)
      expect(scripts.has('disbursement-operations.tsx')).toBe(false)
      expect(scripts.has('personal-history.tsx')).toBe(false)
      const review = await operation('approvals', '批准並發點', organization)
      await review.getByLabel('財務紀錄').selectOption({ index: 1 })
      await expect(review.getByText(/簽到至簽退間隔/)).toBeVisible()
      await expect(review.getByText(/受益.* /).first()).toContainText(member.accountId)
      await expect(review.getByText('每滿 30 分鐘 12 P · v2 · 建議 0 P')).toBeVisible()
      const decisions = page.getByRole('group', { name: '財務具名操作' })
      await review.getByLabel('Points 數量').fill('19')
      await decisions.getByRole('button', { name: '拒絕請款' }).click()
      const rejection = page.getByRole('region', { name: '拒絕請款', exact: true })
      await rejection.getByLabel('財務紀錄').selectOption({ index: 1 })
      await expect(rejection.getByLabel('Points 數量')).toHaveCount(0)
      await expect(rejection.getByRole('button', { name: '拒絕請款' })).toBeEnabled()
      await decisions.getByRole('button', { name: '批准並發點' }).click()
      await review.getByLabel('財務紀錄').selectOption({ index: 1 })
      await expect(review.getByLabel('Points 數量')).toHaveValue('')
      await review.getByLabel('Points 數量').fill('37')
      await review.getByRole('button', { name: '批准並發點' }).click()
      await expect(review.getByRole('status')).toContainText('37 P · 已執行')
      await user.goto(origin + '/notifications')
      await expect(user.getByText('我最近的 10 筆簽退審核結果')).toBeVisible()
      await expect(user.getByText(/已入帳 · \+37 P/)).toBeVisible()
      await user.getByRole('link', { name: '查看簽到時段' }).click()
      await expect(user).toHaveURL(/actions\/activity.*session=[a-f0-9]{64}/)
      const session = new URL(user.url()).searchParams.get('session')
      await user.goto(activity.replace('/actions/', '/insights/') + '?session=' + session)
      await expect(user).toHaveURL(activity + '?session=' + session)
      await user.reload()
      await expect(user.getByText(/已入帳 · \+37 P/)).toBeVisible()
      await user.goto(origin + '/notifications')
      await user.getByRole('link', { name: '開啟積分頁' }).click()
      await expect(user.getByLabel('積分帳戶')).toHaveValue(enterprise)
      await expect(
        user.locator('.mini-app-header').getByRole('button', { name: /我的積分/ }),
      ).toContainText('37 P')
      await expect(user.getByText('37', { exact: true })).toBeVisible()
      await user.reload()
      await expect(user.getByText(/^Finance 意圖 /)).toHaveCount(1)
      await user.getByRole('button', { name: '查詢關聯簽到時段' }).click()
      await user.getByRole('link', { name: '查看簽到時段' }).click()
      await expect(user).toHaveURL(new RegExp('actions/activity.*session=' + session))
      await user.goBack()
      await expect(user.getByText(/^Finance 意圖 /)).toHaveCount(1)
    } finally {
      await context.close()
    }
  },
)

scopedTest('Human 可交錯移動休息並在重新載入後撤回請假', async ({ page, baseURL, actorScope }) => {
  test.setTimeout(120000)
  const origin = new URL(baseURL!).origin
  await openScopedPage(page, origin, actorScope[0])
  const ownerId = 'organization:' + crypto.randomUUID()
  const headers = { origin }
  expect(
    (
      await page.request.post('/api/account/manage-owners', {
        headers,
        data: { action: 'create', accountId: ownerId, name: '人力驗收' },
      })
    ).ok(),
  ).toBe(true)
  const response = await page.request.post('/api/repository/', {
    headers,
    data: { ownerId, name: 'human-' + crypto.randomUUID() },
  })
  expect(response.ok()).toBe(true)
  const { repository } = await response.json()
  const path = '/repositories/' + encodeURIComponent(ownerId) + '/' + repository.id
  await page.goto(path)
  await page.goto(path + '/actions/activity')
  const open = () => page.getByText('人力參與與申請', { exact: true }).click()
  await open()
  for (const name of ['開始移動', '開始休息', '結束移動', '結束休息']) {
    await page.getByRole('button', { name, exact: true }).click()
  }
  await page.getByText('申請請假', { exact: true }).first().click()
  await page.getByLabel('開始（裝置時間）').first().fill('2027-03-10T10:00')
  await page.getByLabel('結束（裝置時間）').first().fill('2027-03-10T11:00')
  await page.getByLabel('原因', { exact: true }).first().fill('測試請假')
  const requests: Array<string> = []
  await page.route('**/_serverFn/**', async (route) => {
    const body = route.request().postData() ?? ''
    if (!body.includes('requestLeave')) return route.fallback()
    requests.push(body)
    if (requests.length !== 1) return route.continue()
    const committed = await route.fetch()
    expect(committed.ok()).toBe(true)
    await route.abort()
  })
  await page.getByRole('button', { name: '申請請假' }).click()
  await expect(page.getByText('尚未確認結果，請重新讀取紀錄。')).toBeVisible()
  await expect(page.getByRole('button', { name: '申請請假' })).toBeDisabled()
  await expect(page.getByText('請假 · 待審')).toHaveCount(1)
  await page.getByRole('button', { name: '重送原操作', exact: true }).click()
  await expect(page.getByRole('button', { name: '重送原操作', exact: true })).toHaveCount(0)
  await expect(page.getByText('請假 · 待審')).toHaveCount(1)
  expect(requests).toHaveLength(2)
  expect(requests[1]).toBe(requests[0])
  await page.unroute('**/_serverFn/**')
  await page.reload()
  await open()
  await expect(page.getByRole('button', { name: '核准', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: '撤回', exact: true }).click()
  await expect(page.getByText('請假 · 已撤回')).toBeVisible()
  await page.getByText('申請補卡', { exact: true }).first().click()
  await page.getByLabel('開始（裝置時間）').last().fill('2024-03-10T10:00')
  await page.getByLabel('結束（裝置時間）').last().fill('2024-03-10T11:00')
  await page.getByLabel('原因', { exact: true }).last().fill('補登現場作業')
  await page.getByRole('button', { name: '申請補卡' }).click()
  await expect(page.getByText('補卡 · 待審')).toBeVisible()
  await page.goBack()
  await expect(page).not.toHaveURL(/actions\/activity$/)
})
