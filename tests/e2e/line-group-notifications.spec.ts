import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { addDays, format } from 'date-fns'
import { createHmac } from 'node:crypto'
import {
  mockOwnerToken,
  mockChannelSecret,
  mockSubject,
  mockToken,
} from '../../mocks/config/mock-values.ts'
import { groupLookupWebhook, groupMessageWebhook } from '../../mocks/fixtures/line-webhook.ts'
import { loginThroughWorkspace, loginWithLine, readAccountId } from '../support/browser-firebase.ts'

/** 等待實際查詢回應，避免在載入中誤判舊資料已消失。 */
async function openConversationPage(
  page: Page,
  path: string,
  action: 'conversation-tools' | 'conversation-review-inbox',
) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.url().endsWith('/api/line/group-notifications') &&
        r.request().method() === 'POST' &&
        r.request().postDataJSON()?.action === action,
    ),
    page.goto(path),
  ])
  expect(response.ok()).toBe(true)
}

async function boundRepository({
  page,
  request,
  baseURL,
  fromCatalog = false,
}: {
  page: Page
  request: APIRequestContext
  baseURL?: string
  fromCatalog?: boolean
}) {
  const origin = new URL(baseURL!).origin
  const headers = { origin }
  await loginThroughWorkspace(page, origin)
  const ownerId = 'organization:' + crypto.randomUUID()
  expect(
    (
      await page.request.post('/api/account/manage-owners', {
        headers,
        data: { action: 'create', accountId: ownerId, name: 'LINE 通知驗收' },
      })
    ).ok(),
  ).toBe(true)
  const repo = await page.request.post('/api/repository/', {
    headers,
    data: { ownerId, name: 'line-group-' + crypto.randomUUID() },
  })
  expect(repo.ok()).toBe(true)
  const repositoryId = (await repo.json()).repository.id
  const resource = { kind: 'Repository', id: repositoryId }
  await loginWithLine(request, origin, mockOwnerToken)
  expect(
    (
      await request.post('/api/line/group-notifications', {
        headers,
        data: { resource, action: 'inspect' },
      })
    ).status(),
  ).toBe(403)

  const repositoryPath = '/repositories/' + encodeURIComponent(ownerId) + '/' + repositoryId
  if (fromCatalog) {
    await page.goto('/tools?workspace=' + encodeURIComponent(ownerId))
    await page
      .getByRole('region', { name: '組織 LINE 群組綁定', exact: true })
      .getByRole('link', { name: '開啟綁定設定', exact: true })
      .click()
    await expect(page.locator('#line-group-settings')).toBeVisible()
    await page.goBack()
    const binding = page.getByRole('region', { name: '儲存庫 LINE 群組綁定', exact: true })
    await binding.getByLabel('目標儲存庫').selectOption(repositoryId)
    await binding.getByRole('link', { name: '儲存庫 LINE 群組設定', exact: true }).click()
    await expect(page).toHaveURL((url) => url.searchParams.get('panel') === 'integrations')
  } else {
    await page.goto(repositoryPath + '/settings#line-group-settings')
    await expect(page).toHaveURL((url) => url.searchParams.get('panel') === 'integrations')
  }
  const panel = page.getByRole('heading', { name: 'LINE 群組整合' }).locator('..')
  // 冷啟動需先載入設定路由，再驗證初始綁定狀態。
  await panel.getByRole('heading', { name: 'LINE 群組整合' }).waitFor()
  await expect(panel.getByText('未綁定', { exact: true })).toBeVisible()
  const groupId = 'C' + crypto.randomUUID().replaceAll('-', '')
  async function deliver({ body, signature }: ReturnType<typeof groupMessageWebhook>) {
    expect(
      (
        await request.post('/api/line/webhook', {
          headers: { 'x-line-signature': signature },
          data: body,
        })
      ).status(),
    ).toBe(200)
  }
  await deliver(groupLookupWebhook(groupId))
  await panel.getByLabel('LINE 群組 ID').fill(groupId)
  await panel.getByRole('button', { name: '綁定群組' }).click()
  // 下一個操作需要已提交的綁定；點擊只會啟動非同步寫入。
  await expect(
    panel.getByRole('listitem').filter({ hasText: groupId }).getByText('已啟用', { exact: true }),
  ).toBeVisible()
  return { headers, repositoryPath, repositoryId, resource, panel, groupId, deliver }
}

test('群組明確送審後可從通知收件匣確認', async ({ page, request, baseURL }) => {
  test.setTimeout(90_000)
  const { headers, resource, groupId, deliver } = await boundRepository({
    page,
    request,
    baseURL,
    fromCatalog: true,
  })
  const enabled = await page.request.post('/api/line/group-notifications', {
    headers,
    data: {
      resource,
      groupId,
      destination: mockSubject,
      action: 'conversation-enable',
      authors: [mockSubject],
      retentionHours: 1,
      membersNotifiedAndAuthorized: true,
      notice: '測試群組已告知',
    },
  })
  expect(enabled.ok(), await enabled.text()).toBe(true)
  const eventId = crypto.randomUUID()
  const text = '待辦：' + eventId
  const body = JSON.stringify({
    destination: mockSubject,
    events: [
      {
        mode: 'active',
        type: 'message',
        timestamp: Date.now(),
        webhookEventId: eventId,
        source: { type: 'group', groupId, userId: mockSubject },
        message: { type: 'text', id: eventId, text },
      },
    ],
  })
  await deliver({
    body,
    eventId,
    signature: createHmac('sha256', mockChannelSecret).update(body).digest('base64'),
  })
  await openConversationPage(page, '/notifications', 'conversation-review-inbox')
  const review = page.getByRole('listitem').filter({ hasText: text })
  await review.getByRole('button', { name: '確認', exact: true }).click()
  await expect(review).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: '通知', exact: true })).toBeVisible()
  await expect(review).toHaveCount(0)
  await openConversationPage(page, '/tools/tasks', 'conversation-tools')
  await expect(page.getByRole('listitem').filter({ hasText: eventId })).toBeVisible()

  await openConversationPage(page, '/', 'conversation-tools')
  await expect(page).toHaveURL((url) => url.pathname === '/home')
  const timeline = page.getByRole('complementary', { name: '時間軸', exact: true })
  await expect(timeline.getByRole('heading', { name: '時間軸', level: 2 })).toBeVisible()
  await expect(timeline.getByRole('listitem').filter({ hasText: eventId })).toBeVisible()
  await openConversationPage(page, '/feed', 'conversation-tools')
  await expect(timeline.getByRole('listitem').filter({ hasText: eventId })).toBeVisible()
})

test('Repository 設定啟用 LINE 簽到簽退，從活動頁重讀結果', async ({ page, request, baseURL }) => {
  test.setTimeout(90_000)
  const { repositoryPath, repositoryId, panel, groupId, deliver } = await boundRepository({
    page,
    request,
    baseURL,
  })
  const attendanceSwitch = panel.getByRole('switch', { name: '簽到簽退' })
  await expect(attendanceSwitch).toHaveAttribute('aria-checked', 'false')
  await attendanceSwitch.click()
  await expect(attendanceSwitch).toHaveAttribute('aria-checked', 'true')

  const entry = groupMessageWebhook(groupId, '簽到')
  await Promise.all([deliver(entry), deliver(entry)])
  await page.goto(repositoryPath + '/insights/activity')
  await expect(page.getByText('未簽退', { exact: true })).toBeVisible()
  await expect(page.getByRole('row')).toHaveCount(2)

  await deliver(groupMessageWebhook(groupId, '簽退 ' + repositoryId))
  await page.reload()
  await expect(page.getByRole('button', { name: '簽退', exact: true })).toBeDisabled()
  await expect(page.getByRole('row')).toHaveCount(2)

  await page.goto(repositoryPath + '/settings?panel=integrations')
  const bindingSwitch = panel.getByRole('switch', { name: '啟用群組' })
  await bindingSwitch.click()
  await expect(panel.getByText('已停用', { exact: true })).toBeVisible()
  await panel.getByRole('button', { name: '解除綁定' }).click()
  await expect(panel.getByText('未綁定', { exact: true })).toBeVisible()
})

test('六種資源的集成子頁共用 LINE 綁定生命週期與當前授權', async ({ page, request, baseURL }) => {
  test.setTimeout(180_000)
  const origin = new URL(baseURL!).origin
  const headers = { origin }
  await loginThroughWorkspace(page, origin)
  const subject = await readAccountId(page.request, origin)
  const organization = 'organization:' + crypto.randomUUID()
  const enterprise = 'enterprise:' + crypto.randomUUID()
  const teamSlug = crypto.randomUUID()
  const team = organization + '/' + teamSlug
  async function post(path: string, data: object) {
    const response = await page.request.post('/api/' + path, { headers, data })
    expect(response.ok(), await response.text()).toBe(true)
    return response.json()
  }
  await post('account/manage-owners', {
    action: 'create',
    accountId: organization,
    name: '群組組織',
  })
  await post('account/manage-owners', {
    action: 'create',
    accountId: enterprise,
    name: '群組企業',
    organizationId: organization,
  })
  await post('account/manage-teams', {
    action: 'create',
    accountId: organization,
    teamId: team,
    name: '群組團隊',
    expectedVersion: 2,
  })
  const enterpriseTeam = enterprise + '/' + crypto.randomUUID()
  await post('account/manage-teams', {
    action: 'create',
    accountId: enterprise,
    teamId: enterpriseTeam,
    name: '群組企業團隊',
    expectedVersion: 1,
  })
  const groupId = 'C' + crypto.randomUUID().replaceAll('-', '')
  const organizationPath = '/organizations/' + encodeURIComponent(organization)
  const { project } = await post('project/create-project', {
    organizationId: organization,
    title: '群組專案',
    requestId: crypto.randomUUID(),
  })
  const { repository } = await post('repository/', {
    ownerId: organization,
    name: 'line-' + crypto.randomUUID(),
  })
  const { adminFirestore } =
    await import('../../src/infrastructure/integrations/firebase/admin/firestore/firestore.server.ts')
  const db = adminFirestore()
  const scopes = [
    { kind: 'User', id: subject, path: '/profile?tab=settings' },
    { kind: 'Organization', id: organization, path: organizationPath + '?section=settings' },
    {
      kind: 'Enterprise',
      id: enterprise,
      path: '/enterprises/' + encodeURIComponent(enterprise) + '?section=settings',
    },
    { kind: 'Team', id: team, path: organizationPath + '/teams/' + teamSlug + '/settings' },
    {
      kind: 'Team',
      id: enterpriseTeam,
      path:
        '/enterprises/' +
        encodeURIComponent(enterprise) +
        '?section=teams&teamSettings=' +
        encodeURIComponent(enterpriseTeam),
    },
    {
      kind: 'Project',
      id: project.id,
      path: '/projects/' + encodeURIComponent(organization) + '/' + project.number + '/settings',
    },
    {
      kind: 'Repository',
      id: repository.id,
      path: '/repositories/' + encodeURIComponent(organization) + '/' + repository.id + '/settings',
    },
  ] as const
  for (const { path, ...resource } of scopes) {
    const { body, signature } = groupLookupWebhook(groupId)
    expect(
      (
        await request.post('/api/line/webhook', {
          headers: { 'x-line-signature': signature },
          data: body,
        })
      ).ok(),
    ).toBe(true)
    const groupRequests: string[] = []
    const record = (request: import('@playwright/test').Request) => {
      if (request.url().endsWith('/api/line/group-notifications') && request.method() === 'POST')
        groupRequests.push(request.postDataJSON()?.action)
    }
    page.on('request', record)
    const mobile = resource.kind === 'Team' || resource.kind === 'Repository'
    await page.setViewportSize({ width: mobile ? 390 : 1280, height: 844 })
    if (resource.id === enterpriseTeam) {
      await page.goto('/enterprises/' + encodeURIComponent(enterprise) + '?section=teams')
      const teamEntry = page
        .getByRole('region', { name: '團隊', exact: true })
        .locator('details')
        .filter({ has: page.locator('summary', { hasText: '群組企業團隊' }) })
      await teamEntry.locator('summary').click()
      await teamEntry.getByRole('link', { name: '設定', exact: true }).click()
      await expect(page).toHaveURL((url) => url.searchParams.get('teamSettings') === enterpriseTeam)
    } else {
      await page.goto(path)
    }
    const integration = page.getByRole('link', { name: '集成', exact: true })
    await expect(integration).toBeVisible()
    await expect(page.getByRole('heading', { name: 'LINE 群組整合' })).toHaveCount(0)
    expect(groupRequests).not.toContain('inspect')
    await integration.click()
    await expect(integration).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { name: 'LINE 群組整合' })).toBeVisible()
    await expect.poll(() => groupRequests.includes('inspect')).toBe(true)
    page.off('request', record)
    const integrationUrl = page.url()
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'LINE 群組整合' })).toHaveCount(0)
    await page.goto(integrationUrl)
    await expect(integration).toHaveAttribute('aria-current', 'page')
    if (
      resource.kind === 'User' ||
      resource.kind === 'Organization' ||
      resource.kind === 'Enterprise'
    ) {
      await page.goto(path + '#line-group-settings')
      await expect(page).toHaveURL((url) => url.searchParams.get('setting') === 'integrations')
    }
    const panel = page.getByRole('heading', { name: 'LINE 群組整合' }).locator('..')
    await expect(panel).toBeVisible()
    if (mobile) {
      await expect
        .poll(() =>
          panel.evaluate((element) => element.getBoundingClientRect().right <= innerWidth + 1),
        )
        .toBe(true)
    }
    await panel.getByLabel('LINE 群組 ID').fill(groupId)
    await panel.getByRole('button', { name: '綁定群組' }).click()
    await expect(panel.getByText(groupId, { exact: true })).toBeVisible()
    const state = await post('line/group-notifications', { action: 'inspect', resource })
    expect(state.bindings.map((binding: { groupId: string }) => binding.groupId)).toEqual([groupId])
    if (resource.kind === 'Repository') expect(state.available).toContain('attendance')
    else expect(state.available).toEqual([])
    const toggle = panel.getByRole('switch', { name: '啟用群組' })
    await toggle.click()
    await expect(panel.getByText('已停用', { exact: true })).toBeVisible()
    await page.reload()
    await expect(panel.getByText('已停用', { exact: true })).toBeVisible()
    await toggle.click()
    await expect(panel.getByText('已啟用', { exact: true })).toBeVisible()

    async function denied(client: APIRequestContext, statuses: number[]) {
      for (const action of ['inspect', 'remove']) {
        const response = await client.post(origin + '/api/line/group-notifications', {
          headers,
          data: { resource, action, groupId },
        })
        expect(statuses).toContain(response.status())
        expect(await response.text()).not.toContain(groupId)
      }
    }
    async function rejectStaleEdit(status: number) {
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) =>
            r.url().endsWith('/api/line/group-notifications') &&
            r.request().postDataJSON()?.action === 'set-state',
        ),
        toggle.click(),
      ])
      expect(response.status()).toBe(status)
      await expect(panel.getByText(groupId, { exact: true })).toHaveCount(0)
    }
    if (resource.kind === 'User') {
      // 個人範圍以本人有效工作階段管理。
      expect((await page.request.delete('/api/firebase-session', { headers })).status()).toBe(204)
      await rejectStaleEdit(401)
      await denied(page.request, [401])
      await loginWithLine(page.request, origin, mockToken)
    } else {
      const owner = db
        .collection('accounts')
        .doc(
          resource.kind === 'Enterprise' || resource.id === enterpriseTeam
            ? enterprise
            : organization,
        )
      const owners = (await owner.get()).get('directOwners')
      await owner.update({ directOwners: [] })
      try {
        await rejectStaleEdit(403)
        await denied(page.request, [403])
      } finally {
        await owner.update({ directOwners: owners })
      }
    }
    await page.reload()
    await panel.getByRole('button', { name: '解除綁定' }).click()
    await expect(panel.getByText('未綁定', { exact: true })).toBeVisible()
    const collection = {
      User: 'users',
      Repository: 'repositories',
      Project: 'projects',
      Team: 'accounts',
      Enterprise: 'accounts',
      Organization: 'accounts',
    }[resource.kind]
    const ref = db
      .collection(collection)
      .doc(resource.kind === 'Team' ? resource.id.split('/')[0] : resource.id)
    const before = (await ref.get()).data()!
    if (resource.kind === 'Team') await ref.update({ teams: [] })
    else await ref.delete()
    try {
      await denied(page.request, [401, 404])
    } finally {
      await ref.set(before)
    }
  }
})

test('真實 OpenAI 將群聊改期收斂到一筆已把關的月曆與時間軸事項', async ({
  page,
  request,
  baseURL,
}) => {
  test.skip(process.env.LIVE_CONVERSATION_AI !== '1', '須明確啟用真實模型驗收')
  test.setTimeout(240000)
  const { headers, resource, groupId, deliver } = await boundRepository({ page, request, baseURL })
  const scope = { resource, groupId, destination: mockSubject }
  const api = (data: object) =>
    page.request.post('/api/line/group-notifications', { headers, data: { ...scope, ...data } })
  expect(
    (
      await api({
        action: 'conversation-enable',
        candidateTimeZone: 'Asia/Taipei',
        membersNotifiedAndAuthorized: true,
        notice: '合成群聊模型驗收',
        authors: [mockSubject],
        retentionHours: 1,
      })
    ).status(),
  ).toBe(200)
  async function send(text: string, concurrent = false) {
    const id = crypto.randomUUID()
    const body = JSON.stringify({
      destination: mockSubject,
      events: [
        {
          type: 'message',
          mode: 'active',
          timestamp: Date.now(),
          webhookEventId: id,
          source: { type: 'group', groupId, userId: mockSubject },
          message: { type: 'text', id, text },
        },
      ],
    })
    const batch = {
      eventId: id,
      body,
      signature: createHmac('sha256', mockChannelSecret).update(body).digest('base64'),
    }
    if (concurrent) await Promise.all([deliver(batch), deliver(batch)])
    else await deliver(batch)
    return batch
  }
  const reviews = async () =>
    (
      (await (await api({ action: 'conversation-review-inbox' })).json()).reviews as {
        groupId: string
        policyId: string
        candidate: {
          id: string
          revision: number
          title: string
          kind: string
          date: string | null
          assignee: string | null
        }
        sources: { id: string; text: string; author: string }[]
      }[]
    ).filter((r) => r.groupId === groupId)
  await send('大家早安，今天氣色真好！')
  expect(await reviews()).toHaveLength(0)
  const original = await send('週五驗收材料')
  const [first] = await reviews()
  expect(first.candidate.kind).toBe('event')
  const revised = await send('改到下週一', true)
  await deliver(revised)
  const rows = await reviews()
  expect(rows).toHaveLength(1)
  const [row] = rows
  const decision = {
    action: 'conversation-review-candidate',
    policyId: row.policyId,
    candidateId: first.candidate.id,
    decision: 'confirm',
  }
  expect((await api({ ...decision, revision: first.candidate.revision })).status()).toBe(409)
  expect(row.candidate.id).toBe(first.candidate.id)
  const localDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date())
  const date = new Date(localDay + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + 7 - ((date.getUTCDay() + 6) % 7))
  const due = date.toISOString().slice(0, 10)
  expect(row.candidate.date).toBe(due)
  expect(row.candidate.assignee).toBeNull()
  expect(row.sources.map((s) => s.text)).toEqual(['週五驗收材料', '改到下週一'])
  expect(row.sources.every((s) => s.author === mockSubject)).toBeTruthy()
  await openConversationPage(page, '/notifications', 'conversation-review-inbox')
  const review = page
    .getByRole('region', { name: '群組待確認事項' })
    .locator(':scope > ul > li')
    .filter({ hasText: groupId })
  await expect(review.getByText('週五驗收材料', { exact: true }).last()).toBeVisible()
  await expect(review.getByText('改到下週一', { exact: true })).toBeVisible()
  await review.getByRole('button', { name: '確認', exact: true }).click()
  await expect(review).toHaveCount(0)
  expect((await api({ ...decision, revision: row.candidate.revision })).status()).toBe(200)
  await openConversationPage(page, '/', 'conversation-tools')
  await expect(
    page.getByRole('listitem').filter({ hasText: row.candidate.title }).filter({ hasText: due }),
  ).toHaveCount(1)
  await openConversationPage(page, '/tools/calendar', 'conversation-tools')
  const day = page.locator(
    '[data-day="' + new Date(due + 'T12:00:00').toLocaleDateString('zh-TW') + '"]',
  )
  await expect(page.locator('[data-day]').first()).toBeVisible()
  if (!(await day.count())) await page.locator('button.rdp-button_next').click()
  await day.first().click()
  await expect(
    page.getByRole('listitem').filter({ hasText: row.candidate.title }).filter({ hasText: due }),
  ).toHaveCount(1)
  // 收回改期後，舊決定消失；只剩原始週五行程可重新送審。
  const unsendId = crypto.randomUUID()
  const retract = JSON.stringify({
    destination: mockSubject,
    events: [
      {
        mode: 'active',
        type: 'unsend',
        webhookEventId: unsendId,
        timestamp: Date.now(),
        source: { type: 'group', groupId, userId: mockSubject },
        unsend: { messageId: revised.eventId },
      },
    ],
  })
  await deliver({
    eventId: unsendId,
    body: retract,
    signature: createHmac('sha256', mockChannelSecret).update(retract).digest('base64'),
  })
  const [restored] = await reviews()
  expect(restored.sources.map((s) => s.id)).toEqual([original.eventId])
  expect((await api({ ...decision, revision: row.candidate.revision })).status()).toBe(409)
  await openConversationPage(page, '/notifications', 'conversation-review-inbox')
  const restoredReview = page
    .getByRole('region', { name: '群組待確認事項' })
    .locator(':scope > ul > li')
    .filter({ hasText: groupId })
  await restoredReview.getByRole('button', { name: '編輯', exact: true }).click()
  await restoredReview.getByLabel('標題').fill('已核對的驗收行程')
  await restoredReview.getByRole('button', { name: '儲存修改' }).click()
  await expect(restoredReview.getByText('已核對的驗收行程', { exact: true })).toBeVisible()
  await restoredReview.getByRole('button', { name: '拒絕', exact: true }).click()
  await expect(restoredReview).toHaveCount(0)
  await send('請小林整理發票清單交給我，日期還沒定。')
  const task = (await reviews()).find((r) => r.candidate.kind === 'task')
  expect(task?.candidate.date).toBeNull()
  expect(task?.candidate.assignee).toContain('小林')
  await send('正式通知大家：即日起所有訪客一律到大廳換證。')
  expect((await reviews()).some((r) => r.candidate.kind === 'announcement')).toBe(true)
  await send('小林，剛才交辦的發票清單不用做了。')
  expect((await reviews()).some((r) => r.candidate.id === task?.candidate.id)).toBe(false)
})

test('真實 OpenAI 以群聊、圖片、附件與語音共編一筆行程，人工修正並收回來源', async ({
  page,
  request,
  baseURL,
}) => {
  test.skip(process.env.LIVE_CONVERSATION_AI !== '1', '須明確啟用真實模型驗收')
  test.setTimeout(240000)
  const { headers, resource, groupId, deliver } = await boundRepository({ page, request, baseURL })
  const api = (data: object) =>
    page.request.post('/api/line/group-notifications', {
      headers,
      data: { resource, groupId, destination: mockSubject, ...data },
    })
  const enable = await api({
    action: 'conversation-enable',
    processAttachmentContent: true,
    includeMediaInAnswers: true,
    candidateTimeZone: 'Asia/Taipei',
    membersNotifiedAndAuthorized: true,
    authors: [mockSubject],
    notice: '合成媒體驗收，已告知並授權 AI 解析、人工審核及管理者引用媒體問答',
    retentionHours: 1,
  })
  expect(enable.ok(), await enable.text()).toBe(true)
  const source = { type: 'group', groupId, userId: mockSubject }
  function sign(event: object) {
    const eventId = crypto.randomUUID()
    const body = JSON.stringify({
      destination: mockSubject,
      events: [
        { mode: 'active', webhookEventId: eventId, timestamp: Date.now(), source, ...event },
      ],
    })
    return {
      eventId,
      body,
      signature: createHmac('sha256', mockChannelSecret).update(body).digest('base64'),
    }
  }
  async function pending() {
    const res = await api({ action: 'conversation-review-inbox' })
    expect(res.ok()).toBe(true)
    const { reviews } = (await res.json()) as {
      reviews: {
        groupId: string
        policyId: string
        candidate: { id: string; revision: number; date: string | null; assignee: string | null }
        sources: { id: string; text: string; label?: string }[]
      }[]
    }
    return reviews.filter((r) => r.groupId === groupId)
  }
  const id = crypto.randomUUID()
  const image = 'media-image-retry-' + id,
    file = 'media-text-' + id,
    audio = 'media-audio-' + id
  await deliver(
    sign({
      type: 'message',
      message: { type: 'text', id, text: '我們要安排一次材料驗收會議，日期和主持人稍後補上。' },
    }),
  )
  const picture = sign({
    type: 'message',
    message: { type: 'image', id: image, contentProvider: { type: 'line' } },
  })
  // 第一次取內容時測試平台回 503。原事件已收妥，舊候選在重送成功前不可確認。
  const firstAttempt = await request.post('/api/line/webhook', {
    headers: { 'x-line-signature': picture.signature },
    data: picture.body,
  })
  expect(firstAttempt.status()).toBe(500)
  expect(await pending()).toHaveLength(0)
  const progress = await (await api({ action: 'conversation-query' })).json()
  expect(progress.media).toContainEqual({ id: image, attachment: 'image', state: 'pending' })
  const retry = { action: 'conversation-retry', policyId: progress.policyId }
  expect((await api({ ...retry, policyId: crypto.randomUUID() })).status()).toBe(409)
  expect((await api(retry)).status()).toBe(200)
  const recovered = await (await api({ action: 'conversation-query' })).json()
  expect(recovered.media).toContainEqual({ id: image, attachment: 'image', state: 'ready' })
  expect((await api(retry)).status()).toBe(200)
  await deliver(picture)
  await deliver(
    sign({ type: 'message', message: { type: 'file', id: file, fileName: '主持人.txt' } }),
  )
  const voice = sign({
    type: 'message',
    message: { type: 'audio', id: audio, contentProvider: { type: 'line' } },
  })
  await Promise.all([deliver(voice), deliver(voice)])
  await deliver(voice)
  const rows = await pending()
  expect(rows).toHaveLength(1)
  const [row] = rows
  expect(new Set(row.sources.map((s) => s.id))).toEqual(new Set([id, image, file, audio]))
  expect(row.sources.find((s) => s.id === audio)?.text).toMatch(/next Monday/i)
  expect(row.sources.find((s) => s.id === image)?.text).toMatch(/Friday/i)
  expect(row.sources.find((s) => s.id === file)?.label).toBe('主持人.txt')
  expect(row.candidate.assignee).toBe('Alex')
  const local = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date())
  const monday = new Date(local + 'T00:00:00Z')
  monday.setUTCDate(monday.getUTCDate() + 7 - ((monday.getUTCDay() + 6) % 7))
  const date = monday.toISOString().slice(0, 10)
  expect(row.candidate.date).toBe(date)
  await openConversationPage(page, '/notifications', 'conversation-review-inbox')
  const review = page
    .getByRole('region', { name: '群組待確認事項' })
    .locator(':scope > ul > li')
    .filter({ hasText: groupId })
  await expect(review.getByRole('list', { name: '來源訊息' }).getByRole('listitem')).toHaveCount(4)
  await review.getByRole('button', { name: '編輯', exact: true }).click()
  const title = '已核對的材料驗收 ' + id.slice(0, 8)
  await review.getByLabel('標題').fill(title)
  await review.getByRole('button', { name: '儲存修改' }).click()
  await expect(review.getByText(title, { exact: true })).toBeVisible()
  const [edited] = await pending()
  const confirm = {
    action: 'conversation-review-candidate',
    policyId: row.policyId,
    candidateId: row.candidate.id,
    decision: 'confirm',
  }
  expect((await api({ ...confirm, revision: row.candidate.revision })).status()).toBe(409)
  await review.getByRole('button', { name: '確認', exact: true }).click()
  await expect(review).toHaveCount(0)
  expect((await api({ ...confirm, revision: edited.candidate.revision })).status()).toBe(200)
  await openConversationPage(page, '/', 'conversation-tools')
  const item = page.getByRole('listitem').filter({ hasText: title })
  await expect(item).toHaveCount(1)
  await expect(item).toContainText(date)
  await openConversationPage(page, '/tools/calendar', 'conversation-tools')
  const day = page.locator(
    '[data-day="' + new Date(date + 'T12:00:00').toLocaleDateString('zh-TW') + '"]',
  )
  await expect(page.locator('[data-day]').first()).toBeVisible()
  if (!(await day.count())) await page.locator('button.rdp-button_next').click()
  await day.first().click()
  await expect(item).toHaveCount(1)
  await expect(item).toContainText(date)
  const agenda = page.getByRole('button', { name: '未來 90 天議程' })
  await agenda.click()
  await expect(agenda).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-day]')).toHaveCount(0)
  await expect(item).toHaveCount(1)
  await expect(item).toContainText(date)
  await deliver(sign({ type: 'unsend', unsend: { messageId: audio } }))
  await deliver(voice)
  await openConversationPage(page, '/', 'conversation-tools')
  await expect(page.getByRole('heading', { name: '時間軸', exact: true })).toBeVisible()
  await expect(item).toHaveCount(0)
  expect((await api({ ...confirm, revision: edited.candidate.revision })).status()).toBe(409)
  const remaining = await pending()
  expect(remaining).toHaveLength(1)
  expect(new Set(remaining[0].sources.map((s) => s.id))).toEqual(new Set([id, image, file]))
  const pdf = 'media-pdf-' + id
  await deliver(
    sign({ type: 'message', message: { type: 'file', id: pdf, fileName: 'notice.pdf' } }),
  )
  const notice = (await pending()).find((row) => row.sources.some((s) => s.id === pdf))
  expect(notice?.sources.find((s) => s.id === pdf)?.text).toMatch(
    /office is closed for renovations/i,
  )
  const ask = { action: 'conversation-ask', question: '根據辦公室公告，辦公室為什麼關閉？' }
  const answer = await (await api(ask)).json()
  expect(answer.summary.topics.flatMap((topic: { sources: string[] }) => topic.sources)).toContain(
    pdf,
  )
  expect(answer.summary.topics.map((topic: { detail: string }) => topic.detail).join('')).toMatch(
    /整修|翻修|裝修|修繕|整建|renovation/i,
  )
  expect((await (await api({ action: 'conversation-query' })).json()).summary).toBeNull()
  await deliver(sign({ type: 'unsend', unsend: { messageId: pdf } }))
  expect((await (await api(ask)).json()).summary).toBeNull()
})

test('近期議程依裝置日期跨月排序，排除昨天及第九十一天', async ({ page, request, baseURL }) => {
  // 這條旅程含新資源綁定、四筆簽章來源與四次獨立人工作業。
  test.slow()
  const { headers, resource, groupId, deliver } = await boundRepository({ page, request, baseURL })
  const api = (data: object) =>
    page.request.post('/api/line/group-notifications', {
      headers,
      data: { resource, groupId, destination: mockSubject, ...data },
    })
  const enabled = await api({
    action: 'conversation-enable',
    authors: [mockSubject],
    retentionHours: 1,
    membersNotifiedAndAuthorized: true,
    notice: '合成議程驗收',
  })
  expect(enabled.status()).toBe(200)
  const today = await page.evaluate(() => new Date().toLocaleDateString('sv-SE'))
  const prefix = '議程驗收-' + crypto.randomUUID()
  const events = [89, -1, 90, 0].map((offset) => {
    const date = new Date(today + 'T00:00:00Z')
    date.setUTCDate(date.getUTCDate() + offset)
    return {
      mode: 'active',
      type: 'message',
      timestamp: Date.now(),
      webhookEventId: crypto.randomUUID(),
      source: { type: 'group', groupId, userId: mockSubject },
      message: {
        type: 'text',
        id: crypto.randomUUID(),
        text: '行程：' + date.toISOString().slice(0, 10) + ' ' + prefix + '/' + offset,
      },
    }
  })
  const body = JSON.stringify({ destination: mockSubject, events })
  await deliver({
    eventId: events[0].webhookEventId,
    body,
    signature: createHmac('sha256', mockChannelSecret).update(body).digest('base64'),
  })
  const inbox = await api({ action: 'conversation-review-inbox' })
  const { reviews } = (await inbox.json()) as {
    reviews: { groupId: string; policyId: string; messageId: string; sourceVersion: number }[]
  }
  const own = reviews.filter((r) => r.groupId === groupId)
  expect(own).toHaveLength(4)
  for (const { policyId, messageId, sourceVersion } of own)
    expect(
      (await api({ action: 'conversation-confirm', policyId, messageId, sourceVersion })).status(),
    ).toBe(200)
  await openConversationPage(page, '/tools/calendar', 'conversation-tools')
  await page.getByRole('button', { name: '未來 90 天議程' }).click()
  const visible = page.getByRole('listitem').filter({ hasText: prefix })
  await expect(visible).toHaveCount(2)
  await expect(visible.first()).toContainText(prefix + '/0')
  await expect(visible.last()).toContainText(prefix + '/89')
})

test('Playground 經具名操作查閱、啟用及取消群組摘要', async ({ page, request, baseURL }) => {
  test.slow()
  const { headers, resource, groupId } = await boundRepository({ page, request, baseURL })
  const scope = { resource, groupId, destination: mockSubject }
  const response = await page.request.post('/api/line/group-notifications', {
    headers,
    data: {
      ...scope,
      action: 'conversation-enable',
      authors: [mockSubject],
      retentionHours: 168,
      membersNotifiedAndAuthorized: true,
      notice: '測試成員已同意摘要',
    },
  })
  expect(response.status()).toBe(200)
  await page.goto('/tools')
  const rejected = await page.evaluate(async (target) => {
    const module =
      '/src/routes/functions/conversation/digest-subscription/digest-subscription.functions.ts'
    const { run } = await import(module)
    return run({ data: { ...target, action: 'read', subject: 'another-account' } })
  }, scope)
  expect(rejected).toMatchObject({ status: 'forbidden' })
  const panel = page.getByRole('region', { name: '群組摘要', exact: true })
  const choices = panel.getByRole('group', { name: '摘要訂閱操作', exact: true })
  const digest = panel.getByRole('region', { name: '群組摘要 · ' + groupId, exact: true })
  async function openOperation(label: string, action: string) {
    const operation = choices.getByRole('button', { name: label, exact: true })
    await operation.click()
    await expect(operation).toHaveAttribute(
      'data-operation-id',
      'conversation.digestSubscription.' + action,
    )
    await digest
      .getByRole('button', { name: '每日群組摘要與提醒 · ' + groupId, exact: true })
      .click()
  }
  await openOperation('查閱', 'read')
  await expect(digest.getByText('尚未啟用每日私訊', { exact: true })).toBeVisible()
  await openOperation('啟用每日私訊', 'subscribe')
  await digest.getByLabel('本人的 LINE 使用者 ID').fill(mockSubject)
  await digest.getByLabel('成員已同意每日摘要與提醒的告知紀錄').fill('測試本人私訊')
  await digest.getByRole('button', { name: '啟用每日私訊', exact: true }).click()
  await expect(digest.getByText('下次排程')).toBeVisible()
  await page.reload()
  await openOperation('取消每日私訊', 'cancel')
  await expect(digest.getByText('下次排程')).toBeVisible()
  await digest.getByRole('button', { name: '取消每日私訊', exact: true }).click()
  await expect(digest.getByText('尚未啟用每日私訊', { exact: true })).toBeVisible()
  const reread = await page.request.post('/api/line/group-notifications', {
    headers,
    data: { ...scope, action: 'conversation-digest-settings' },
  })
  expect(reread.status()).toBe(200)
  expect(await reread.json()).toMatchObject({ status: 'ok', version: 2, nextAt: null })
})

test('每日群組摘要與未結提醒經本人授權、確認、排程重送、收回、撤權及取消', async ({
  page,
  request,
  baseURL,
}) => {
  test.skip(process.env.LIVE_CONVERSATION_AI !== '1', '須明確啟用真實 OpenAI')
  test.setTimeout(240_000)
  const { headers, resource, groupId, deliver } = await boundRepository({ page, request, baseURL })
  const scope = { resource, groupId, destination: mockSubject }
  const api = (fields: object) =>
    page.request.post('/api/line/group-notifications', { headers, data: { ...scope, ...fields } })
  expect(
    (
      await api({
        action: 'conversation-enable',
        authors: [mockSubject],
        retentionHours: 168,
        membersNotifiedAndAuthorized: true,
        notice: '測試成員授權候選及本人私訊摘要',
        candidateTimeZone: 'Asia/Taipei',
      })
    ).status(),
  ).toBe(200)
  async function send(message: string) {
    const id = crypto.randomUUID()
    await event({ type: 'message', message: { type: 'text', text: message, id } })
    return id
  }
  async function event(payload: object) {
    const eventId = crypto.randomUUID()
    const body = JSON.stringify({
      destination: mockSubject,
      events: [
        {
          eventId,
          webhookEventId: eventId,
          timestamp: Date.now(),
          mode: 'active',
          source: { type: 'group', groupId, userId: mockSubject },
          ...payload,
        },
      ],
    })
    await deliver({
      eventId,
      body,
      signature: createHmac('sha256', mockChannelSecret).update(body).digest('base64'),
    })
  }
  const settings = async () =>
    (await (await api({ action: 'conversation-digest-settings' })).json()) as {
      policyId: string
      version: number
      nextAt: number | null
    }
  const { policyId } = await settings()
  const notice = '已向成員告知：單群 24 小時對話摘要、未結清單只送政策管理者'
  const subscription = {
    action: 'conversation-set-digest',
    version: 0,
    policyId,
    recipient: mockSubject,
    notice,
  }
  expect((await api({ ...subscription, recipient: 'U' + 'f'.repeat(32) })).status()).toBe(403)
  // 即使還沒有第一筆正式事項，管理者也能在提醒畫面找到並啟用訂閱。
  await openConversationPage(page, '/reminders', 'conversation-tools')
  await page.getByRole('button', { name: '每日群組摘要與提醒 · ' + groupId }).click()
  await page.getByLabel('本人的 LINE 使用者 ID').fill(mockSubject)
  await page.getByLabel('成員已同意每日摘要與提醒的告知紀錄').fill(notice)
  await page.getByRole('button', { name: '啟用每日私訊' }).click()
  await expect(page.getByRole('button', { name: '取消每日私訊' })).toBeVisible()
  for (const response of await Promise.all([api(subscription), api(subscription)]))
    expect(response.status()).toBe(200)
  const first = await settings()
  expect(first.version).toBe(1)
  const slot = first.nextAt!
  const source = await send('請小林核對三角帳篷的數量，並回報結果。')
  await openConversationPage(page, '/notifications', 'conversation-review-inbox')
  const review = page
    .getByRole('region', { name: '群組待確認事項' })
    .locator(':scope > ul > li')
    .filter({ hasText: groupId })
  await expect(review).toContainText('三角帳篷')
  await review.getByRole('button', { name: '確認', exact: true }).click()
  await expect(review).toHaveCount(0)
  await openConversationPage(page, '/tools/tasks', 'conversation-tools')
  const task = page.getByRole('listitem').filter({ hasText: '三角帳篷' })
  await expect(task).toHaveCount(1)

  // 用生產掃描及派送函式推進排程時鐘，所有來源、授權與工作均經真實 Emulator 交易。
  const { adminFirestore } =
    await import('../../src/infrastructure/integrations/firebase/admin/firestore/firestore.server.ts')
  const { enqueueConversationDigests, resolveConversationDigest } =
    await import('../../src/bootstrap/operations/line-messaging/conversation-digest.server.ts')
  const { sendLineDelivery } =
    await import('../../src/bootstrap/operations/line-messaging/line-delivery.server.ts')
  const { deliveryOutbox, deliveryRetryKey } =
    await import('../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts')
  const { startPlatform } = await import('../../mocks/line/simulator/line-api-simulator.ts')
  const { LineBotClient } = await import('@line/bot-sdk')
  const { botToken } = await import('../../mocks/fixtures/line-api-fixtures.ts')
  const db = adminFirestore()
  const receipts: { key: string; to: string; messages: unknown[] }[] = []
  const platform = await startPlatform(false, (to, messages, key) =>
    receipts.push({ to, messages, key }),
  )
  try {
    const client = LineBotClient.fromChannelAccessToken({
      channelAccessToken: botToken,
      apiBaseURL: platform.baseURL,
    })
    const keyFor = (at: number) => deliveryRetryKey(['conversation-digest', policyId, String(at)])
    const key = keyFor(slot)
    const original = client.pushMessage.bind(client)
    let dropAck = true
    client.pushMessage = async (body, k) => {
      const response = await original(body, k)
      if (k === key && dropAck) {
        dropAck = false
        throw Error('合成 LINE 已收妥，連線於回應前中斷')
      }
      return response
    }
    expect(await enqueueConversationDigests(db, () => slot - 1)).toBe(0)
    const sweepStarted = performance.now()
    const counts = await Promise.all([
      enqueueConversationDigests(db, () => slot),
      enqueueConversationDigests(db, () => slot),
    ])
    const sweepMs = Math.round(performance.now() - sweepStarted)
    expect(counts[0] + counts[1]).toBe(1)
    const job = db.collection('lineDeliveries').doc(key)
    const location = (await job.get()).get('digest')
    expect(JSON.stringify((await job.get()).data())).not.toContain('帳篷')
    async function drain(at: number) {
      for (let i = 0; i < 20 && (await sendLineDelivery(db, client, () => at)); i++) {}
    }
    await drain(slot)
    expect(await deliveryOutbox(db).status(key)).toBe('pending')
    const accepted = receipts.filter((r) => r.key === key)
    expect(accepted).toHaveLength(1)
    expect(accepted[0].to).toBe(mockSubject)
    const sent = JSON.stringify(accepted[0].messages)
    expect(sent).toContain('AI 對話整理（未經人工確認）')
    expect(sent).toContain(source)
    expect(sent).toContain(groupId)
    expect(sent).toContain(resource.id)
    expect(sent).toContain('Tools 已確認')
    expect(sent).toContain('三角帳篷')
    expect(sent).toContain(new Date(slot).toISOString())
    // 第一次已成功產生摘要，重送必須復用當期快取。
    expect(
      await resolveConversationDigest(
        db,
        location,
        () => slot + 3000,
        async () => {
          throw Error('重複生成摘要')
        },
      ),
    ).toBeDefined()
    await drain(slot + 3000)
    expect(await deliveryOutbox(db).status(key)).toBe('accepted')
    const attempts = (await job.get()).get('attempts')
    expect(attempts).toBe(2)
    console.info(
      '每日交付量測',
      JSON.stringify({
        sweeps: counts.length,
        queued: counts[0] + counts[1],
        sweepMs,
        attempts,
        accepted: receipts.filter((r) => r.key === key).length,
      }),
    )
    expect(receipts.filter((r) => r.key === key)).toHaveLength(1)
    await task.getByRole('button', { name: '結案', exact: true }).click()
    await expect(task).toHaveCount(0)
    await page.getByRole('button', { name: '查看已結案' }).click()
    await expect(task).toContainText('已結案')
    await event({ type: 'unsend', unsend: { messageId: source } })
    expect(await resolveConversationDigest(db, location, () => slot + 4000)).toBeUndefined()
    // 保留一筆確實應送的正式事項，使後續撤權／取消驗收不能因清單為空而假通過。
    const followup = await send('待辦：核對補貨清單')
    const inbox = await (await api({ action: 'conversation-review-inbox' })).json()
    const manual = inbox.reviews.find((r: { messageId: string }) => r.messageId === followup)
    expect(manual).toBeDefined()
    expect(
      (
        await api({
          action: 'conversation-confirm',
          policyId,
          messageId: followup,
          sourceVersion: manual.sourceVersion,
        })
      ).status(),
    ).toBe(200)
    const day = 86_400_000
    expect(await enqueueConversationDigests(db, () => slot + day)).toBe(1)
    const second = keyFor(slot + day)
    const secondJob = (await db.collection('lineDeliveries').doc(second).get()).get('digest')
    const allowed = await resolveConversationDigest(db, secondJob, () => slot + day)
    expect(JSON.stringify(allowed)).toContain('核對補貨清單')
    expect(JSON.stringify(allowed)).not.toContain(source)
    expect(
      await resolveConversationDigest(
        db,
        { ...secondJob, groupId: 'C' + 'e'.repeat(32) },
        () => slot + day,
      ),
    ).toBeUndefined()
    expect(await resolveConversationDigest(db, secondJob, () => slot + 7 * day)).toBeUndefined()
    // 在同一個原本可送的時段單獨跨越政策期限，不依賴排程工作本身過期。
    const group = (await db.collection('lineConversations').where('groupId', '==', groupId).get())
      .docs[0]
    const expiry = group.get('policy.expiresAt')
    try {
      await group.ref.update({ 'policy.expiresAt': slot + day + 50 })
      expect(await resolveConversationDigest(db, secondJob, () => slot + day + 50)).toBeUndefined()
    } finally {
      await group.ref.update({ 'policy.expiresAt': expiry })
    }
    const owner = (await db.doc('repositories/' + resource.id).get()).get('ownerId')
    const account = db.doc('accounts/' + owner)
    const before = (await account.get()).data()!
    try {
      await account.update({ directOwners: [], members: [] })
      await drain(slot + day)
      expect(await deliveryOutbox(db).status(second)).toBe('rejected')
    } finally {
      await account.set(before)
    }
    expect(await enqueueConversationDigests(db, () => slot + 2 * day)).toBe(1)
    const cancel = { ...subscription, recipient: null, version: 1 }
    await openConversationPage(page, '/reminders', 'conversation-tools')
    await page.getByRole('button', { name: '每日群組摘要與提醒 · ' + groupId }).click()
    await page.getByRole('button', { name: '取消每日私訊' }).click()
    await expect(page.getByRole('button', { name: '啟用每日私訊' })).toBeVisible()
    expect((await api(cancel)).status()).toBe(200)
    expect((await api(subscription)).status()).toBe(409)
    await drain(slot + 2 * day)
    expect(await deliveryOutbox(db).status(keyFor(slot + 2 * day))).toBe('rejected')
    expect(await enqueueConversationDigests(db, () => slot + 3 * day)).toBe(0)
    expect(
      receipts.filter(
        (r) => r.to === mockSubject && JSON.stringify(r.messages).includes('群組摘要'),
      ),
    ).toHaveLength(1)
  } finally {
    await platform.close()
  }
})

test('Tools 五類事項保留來源並走各域生命週期', async ({ page, request, baseURL }) => {
  test.setTimeout(220_000)
  const { headers, repositoryPath, resource, groupId, deliver } = await boundRepository({
    page,
    request,
    baseURL,
  })
  const scope = { resource, groupId, destination: mockSubject }
  const enabled = await page.request.post('/api/line/group-notifications', {
    headers,
    data: {
      ...scope,
      action: 'conversation-enable',
      authors: [mockSubject],
      retentionHours: 1,
      membersNotifiedAndAuthorized: true,
      notice: '測試群組已告知',
    },
  })
  expect(enabled.ok()).toBe(true)
  const label = crypto.randomUUID().slice(0, 8)
  const date = format(addDays(new Date(), 2), 'yyyy-MM-dd')
  const later = format(addDays(new Date(), 5), 'yyyy-MM-dd')
  const names = ['盤點', '會勘', '集合', '車資', '出發'].map((name) => name + label)
  const messages = [
    '待辦：' + names[0],
    '行程：' + date + ' ' + names[1],
    '公告：' + names[2],
    '報帳：TWD 27.50 ' + names[3],
    '提醒：' + date + ' ' + names[4],
  ]
  const body = JSON.stringify({
    destination: mockSubject,
    events: messages.map((text) => {
      const id = crypto.randomUUID()
      return {
        mode: 'active',
        type: 'message',
        timestamp: Date.now(),
        webhookEventId: id,
        source: { type: 'group', groupId, userId: mockSubject },
        message: { type: 'text', id, text },
      }
    }),
  })
  await deliver({
    body,
    eventId: crypto.randomUUID(),
    signature: createHmac('sha256', mockChannelSecret).update(body).digest('base64'),
  })
  await openConversationPage(page, '/notifications', 'conversation-review-inbox')
  for (const text of messages) {
    const row = page.getByRole('listitem').filter({ hasText: text })
    await row.getByRole('button', { name: '確認', exact: true }).click()
    await expect(row).toHaveCount(0)
  }
  const toolRow = (index: number) => page.getByRole('listitem').filter({ hasText: names[index] })
  const openTools = (view: string) =>
    openConversationPage(
      page,
      view === 'reminders'
        ? '/reminders'
        : view === 'expenses'
          ? '/tools/finance-applications'
          : '/tools/' + view,
      'conversation-tools',
    )
  await openTools('tasks')
  const task = toolRow(0)
  await task.getByRole('button', { name: '更改日期' }).click()
  await expect(task.getByLabel('安排日期')).toHaveAttribute('data-slot', 'input')
  await task.getByLabel('安排日期').fill(later)
  await task.getByRole('button', { name: '儲存日期' }).click()
  await expect(task).toContainText(later)
  await task.getByRole('button', { name: '結案', exact: true }).click()
  await expect(task).toHaveCount(0)
  await page.getByRole('button', { name: '查看已結案' }).click()
  await expect(task).toContainText('已結案')
  await openTools('calendar')
  await page.getByRole('button', { name: '未來 90 天議程' }).click()
  const event = toolRow(1)
  await event.getByRole('button', { name: '更改日期' }).click()
  await event.getByLabel('安排日期').fill(later)
  await event.getByRole('button', { name: '儲存日期' }).click()
  await expect(event).toContainText(later)
  await event.getByRole('button', { name: '取消安排' }).click()
  await expect(event).toHaveCount(0)
  await openTools('announcements')
  const announcement = toolRow(2)
  await announcement.getByRole('button', { name: '撤回公告' }).click()
  await expect(announcement).toHaveCount(0)
  await openTools('reminders')
  const reminder = toolRow(4)
  await reminder.getByRole('button', { name: '結案', exact: true }).click()
  await expect(reminder).toHaveCount(0)
  await page.getByRole('button', { name: '查看已結案' }).click()
  await expect(reminder).toContainText('已結案')
  await page.goto(repositoryPath)
  await page.getByRole('link', { name: '內容', exact: true }).click()
  await page.getByText('New file', { exact: true }).click()
  await page.getByLabel('檔案名稱').fill('車資收據')
  await page.getByLabel('上傳檔案').setInputFiles({
    name: 'receipt.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('TWD 27.50'),
  })
  await page.getByRole('button', { name: '建立檔案' }).click()
  await expect(page.getByRole('link', { name: '車資收據', exact: true })).toBeVisible()
  await openTools('expenses')
  const expense = toolRow(3)
  await expect(expense).toContainText('TWD 27.50 · 待補證據')
  await expense.getByRole('button', { name: '補上憑證' }).click()
  await expense.getByLabel('證據檔案').selectOption({ label: '車資收據' })
  await expense.getByLabel('證據版本').selectOption({ label: '版本 1' })
  await expense.getByRole('button', { name: '固定憑證並送出' }).click()
  await expect(expense).toContainText('TWD 27.50 · 待審批')
  await openTools('expenses')
  await expect(expense).toContainText('TWD 27.50 · 待審批')
  await page.goto('/tools/finance-reconciliation')
  const direct = page.getByRole('region', { name: '直接管理事項' })
  await direct.getByLabel('業務帳戶').selectOption(decodeURIComponent(repositoryPath.split('/')[2]))
  await direct.getByLabel('業務儲存庫').selectOption(resource.id)
  const claim = direct.getByRole('listitem').filter({ hasText: names[3] })
  await expect(claim).toHaveCount(1)
  await expect(claim).toContainText('待審批')
})

test('Tools 在沒有群聊政策時直接建立及管理五類事項', async ({ page, baseURL }) => {
  test.setTimeout(220_000)
  const origin = new URL(baseURL!).origin
  const headers = { origin }
  await loginThroughWorkspace(page, origin)
  const ownerId = 'organization:' + crypto.randomUUID()
  const suffix = crypto.randomUUID().slice(0, 7)
  const repositoryName = 'native-tools-' + suffix
  expect(
    (
      await page.request.post('/api/account/manage-owners', {
        headers,
        data: { action: 'create', accountId: ownerId, name: '業務作業 ' + suffix },
      })
    ).ok(),
  ).toBe(true)
  const created = await page.request.post('/api/repository/', {
    headers,
    data: { ownerId, name: repositoryName },
  })
  expect(created.ok()).toBe(true)
  const repositoryId = (await created.json()).repository.id
  const repositoryPath = '/repositories/' + encodeURIComponent(ownerId) + '/' + repositoryId
  const native = page.getByRole('region', { name: '直接管理事項' })
  const entries = {
    tasks: '開啟待辦頁',
    calendar: '開啟行事曆',
    reminders: '提醒',
    announcements: '開啟公告頁',
    expenses: '申請',
  } as const
  async function open(view: keyof typeof entries) {
    await page.goto('/tools?workspace=' + encodeURIComponent(ownerId))
    const catalog = page.getByRole('region', { name: '業務工具' })
    if (view === 'reminders') {
      await page
        .getByRole('group', { name: '功能' })
        .getByRole('link', { name: entries[view], exact: true })
        .click()
    } else {
      await catalog.getByRole('link', { name: entries[view], exact: true }).click()
    }
    const path =
      view === 'reminders'
        ? '/reminders'
        : view === 'expenses'
          ? '/tools/finance-applications'
          : '/tools/' + view
    await expect(page).toHaveURL(
      (url) => url.pathname === path && url.searchParams.get('workspace') === ownerId,
    )
    await native.getByLabel('業務帳戶').selectOption(ownerId)
    await native.getByLabel('業務儲存庫').selectOption(repositoryId)
  }
  const date = format(addDays(new Date(), 2), 'yyyy-MM-dd')
  for (const [view, noun, createForm, editForm, createLabel, editLabel] of [
    ['tasks', '待辦', '建立事項', '編輯事項', '建立', '儲存修改'],
    ['calendar', '日期行程', '日期行程表單', '日期行程表單', '建立', '改期'],
    ['reminders', '提醒', '提醒表單', '提醒表單', '建立', '改期'],
    ['announcements', '公告', '公告表單', '公告表單', '發布', '修訂'],
  ] as const) {
    await open(view)
    await native.getByRole('button', { name: '建立' + noun, exact: true }).click()
    const form = native.getByRole('form', { name: createForm, exact: true })
    await form.getByLabel('名稱').fill(noun + suffix)
    if (view === 'announcements') await form.getByLabel('公告內容').fill('初版內容')
    else if (view !== 'tasks') await form.getByLabel('日期').fill(date)
    await form.getByRole('button', { name: createLabel, exact: true }).click()
    const row = native.getByRole('listitem').filter({ hasText: noun + suffix })
    await expect(row).toHaveCount(1)
    await row.getByRole('button', { name: '編輯' }).click()
    const edit = native.getByRole('form', { name: editForm, exact: true })
    await edit.getByLabel('名稱').fill(noun + suffix + '新版')
    await edit.getByRole('button', { name: editLabel, exact: true }).click()
    await expect(row).toContainText('新版')
    if (view === 'tasks' || view === 'reminders') {
      await row.getByRole('button', { name: '結案' }).click()
      await expect(row).toContainText('已結案')
    } else {
      await row.getByRole('button', { name: view === 'calendar' ? '取消安排' : '撤回公告' }).click()
      await expect(row).toHaveCount(0)
    }
  }
  await page.goto(repositoryPath)
  await page.getByRole('link', { name: '內容', exact: true }).click()
  await page.getByText('New file', { exact: true }).click()
  await page.getByLabel('檔案名稱').fill('直接申報收據')
  await page.getByLabel('上傳檔案').setInputFiles({
    name: 'receipt.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('TWD 12.50'),
  })
  await page.getByRole('button', { name: '建立檔案' }).click()
  await expect(page.getByRole('link', { name: '直接申報收據', exact: true })).toBeVisible()
  await open('expenses')
  await native.getByRole('button', { name: '建立申請' }).click()
  const expense = native.getByRole('form', { name: '費用申請', exact: true })
  await expense.getByLabel('名稱').fill('直接報帳 ' + suffix)
  await expense.getByLabel('申請金額').fill('12.50')
  await expense.getByLabel('證據檔案').selectOption({ label: '直接申報收據' })
  await expense.getByLabel('證據版本').selectOption({ label: '版本 1' })
  await expense.getByRole('button', { name: '固定憑證並送出' }).click()
  await expect(native.getByText('操作已完成')).toBeVisible()
  await page.goto('/tools/finance-reconciliation?workspace=' + encodeURIComponent(ownerId))
  await native.getByLabel('業務帳戶').selectOption(ownerId)
  await native.getByLabel('業務儲存庫').selectOption(repositoryId)
  await expect(native.getByRole('listitem').filter({ hasText: suffix })).toContainText('待審批')
  await expect(native.getByRole('listitem').filter({ hasText: suffix })).toContainText('12.50')
})
