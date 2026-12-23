import { randomBytes, randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { api, callOperation, login, repositoryOwnerName } from './e2e-actors.fixture'
import { post, register } from './e2e-registration.fixture'

test('signed group create opens a separate binding confirmation that survives reload', async ({
  page,
  request,
}) => {
  const { actor, scope, envelope } = await register(request)
  await login(page, actor.name, scope)
  const groupId = 'C' + randomBytes(16).toString('hex')
  const name = 'site-' + randomBytes(5).toString('hex')
  const event = {
    type: 'message',
    mode: 'active',
    timestamp: Date.now(),
    webhookEventId: randomUUID(),
    replyToken: randomUUID(),
    source: { type: 'group', groupId, userId: actor.subject },
    message: {
      id: String(Date.now()),
      type: 'text',
      text: '@bot 綁定',
      mention: { mentionees: [{ type: 'user', isSelf: true, index: 0, length: 4 }] },
    },
  }
  expect((await post(request, envelope(event))).status()).toBe(200)
  const personal = page.getByRole('button', { name: /^(Personal account|個人帳戶) ·/ })
  await page.goto('/home?line=bind&groupId=' + groupId)
  await personal.click()
  await page.getByRole('button', { name: /^(Create repository|建立程式庫)$/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox').fill(name)
  await dialog.getByRole('button', { name: /^(Create repository|建立程式庫)$/ }).click()
  await expect(page.locator('input[readonly]')).toHaveValue(groupId)
  await page.getByRole('button', { name: /^(Bind group|綁定群組)$/ }).click()
  await expect(page.locator('code').filter({ hasText: groupId })).toBeVisible()
  await page.goto('/home?line=repositories')
  await personal.click()
  await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible()
  const other = 'C' + randomBytes(16).toString('hex')
  await page.goto('/home?line=bind&groupId=' + other)
  await personal.click()
  await page.getByRole('button', { name, exact: true }).click()
  await expect(page.locator('input[readonly]')).toHaveValue(other)
  const rejected = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/line/group-notifications') &&
      response.request().postDataJSON()?.action === 'bind',
  )
  await page.getByRole('button', { name: /^(Bind group|綁定群組)$/ }).click()
  expect((await rejected).status()).toBe(409)
  await expect(page.locator('code').filter({ hasText: other })).toHaveCount(0)
  await page.goto('/home?line=bind&groupId=' + groupId)
  await personal.click()
  await page.getByRole('button', { name, exact: true }).click()
  await expect(page.locator('code').filter({ hasText: groupId })).toBeVisible()
})

test('private creation commits four resource kinds only after current confirmation', async ({
  page,
  request,
}) => {
  test.setTimeout(140000)
  const { actor, scope, envelope } = await register(request)
  const expectedSubject = await login(page, actor.name, scope)
  async function send(payload: object) {
    const webhookEventId = randomUUID()
    const body = envelope({
      mode: 'active',
      source: { type: 'user', userId: actor.subject },
      timestamp: Date.now(),
      webhookEventId,
      replyToken: randomBytes(16).toString('hex'),
      ...payload,
    })
    expect((await post(request, body)).status()).toBe(200)
    return webhookEventId
  }
  const text = (value: string) =>
    send({ type: 'message', message: { type: 'text', text: value, id: String(Date.now()) } })
  const click = (data: string) => send({ type: 'postback', postback: { data } })
  async function create(command: string, name: string) {
    const id = await text(command)
    await text(name)
    await click('create:' + id + ':1:confirm')
    const data = 'create:' + id + ':2:confirm'
    await click(data)
    await click(data)
  }
  const title = 'project-' + randomUUID()
  const repo = 'repo-' + randomUUID()
  const org = '研發組織-' + randomUUID()
  const team = 'team-' + randomUUID()
  await create('建立專案', title)
  const projects = await callOperation(page, 'listProjects', { expectedSubject })
  expect(projects.projects.filter((p: { title: string }) => p.title === title)).toHaveLength(1)
  await create('建立儲存庫', repo)
  await repositoryOwnerName(expectedSubject)
  const list = await api(page, '/api/user/repos')
  expect(list.body.filter((p: { name: string }) => p.name === repo)).toHaveLength(1)
  const directory = (accountId?: string) =>
    callOperation(page, 'directory', accountId ? { accountId } : {})
  const id = await text('建立組織 ' + org)
  await click('create:' + id + ':1:edit')
  await click('create:' + id + ':1:confirm')
  expect(JSON.stringify(await directory())).not.toContain(org)
  await text(org)
  await click('create:' + id + ':3:confirm')
  const accounts = (await directory()).accounts
  const owned = accounts.filter((a: { name: string }) => a.name === org)
  expect(owned).toHaveLength(1)
  await create('建立團隊', team)
  const teams = (await directory(owned[0].id)).teams
  expect(teams.filter((t: { name: string }) => t.name === team)).toHaveLength(1)
  await page.goto('/home?line=organizations')
  await expect(page.getByRole('link', { name: org, exact: true })).toBeVisible()
  // Exercise the actual form without pre-claiming a login in the fixture.
  const groupId = 'C' + randomBytes(16).toString('hex')
  await page.goto('/home?line=bind&groupId=' + groupId)
  await page.getByRole('button', { name: new RegExp(org + '$') }).click()
  const createRepo = /^(Create repository|建立程式庫)$/
  await page.getByRole('button', { name: createRepo }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox').fill('operations')
  const posted = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname.startsWith('/api/orgs/'),
  )
  await dialog.getByRole('button', { name: createRepo }).click()
  const response = await posted
  expect(response.status()).toBe(201)
  const loginName = await repositoryOwnerName(expectedSubject, owned[0].id)
  expect(new URL(response.url()).pathname).toBe('/api/orgs/' + loginName + '/repos')
  expect(await response.json()).toMatchObject({
    owner: { login: loginName, id: owned[0].id },
    full_name: loginName + '/operations',
  })
  await page.goto('/home?line=new-enterprise')
  await page
    .getByRole('button', { name: /^(建立企業|Create enterprise)$/ })
    .click({ timeout: 15000 })
  const enterprise = 'enterprise-' + randomBytes(4).toString('hex')
  await page.locator('form input[name="name"]').fill(enterprise)
  await page.getByRole('button', { name: /^(確認建立|Confirm creation)/ }).click()
  await expect(page).toHaveURL(/\/enterprises\//)
  await page.goto('/home?line=enterprises')
  await expect(page.getByRole('link', { name: enterprise, exact: true })).toBeVisible()
})

test('project binding needs a fresh group mention and cannot reuse consumed proof', async ({
  page,
  request,
}) => {
  const { actor, scope, envelope } = await register(request)
  const expectedSubject = await login(page, actor.name, scope)
  const groupId = 'C' + randomBytes(16).toString('hex')
  const title = 'project-' + randomBytes(5).toString('hex')
  const created = await callOperation(page, 'createProject', {
    title,
    requestId: randomUUID(),
    subject: expectedSubject,
  })
  expect(created.status).toBe('ok')
  const resource = { kind: 'Project', id: created.project.id }
  const endpoint = '/api/line/group-notifications'
  const bind = () => api(page, endpoint, { expectedSubject, action: 'bind', resource, groupId })
  expect((await bind()).code).toBe(409)
  const event = {
    type: 'message',
    mode: 'active',
    timestamp: Date.now(),
    webhookEventId: randomUUID(),
    replyToken: randomUUID(),
    source: { type: 'group', groupId, userId: actor.subject },
    message: {
      id: String(Date.now()),
      type: 'text',
      text: '@bot 綁定',
      mention: { mentionees: [{ type: 'user', isSelf: true, index: 0, length: 4 }] },
    },
  }
  expect((await post(request, envelope(event))).status()).toBe(200)
  await page.goto('/home?line=bind&groupId=' + groupId)
  await page.getByRole('button', { name: /^(Personal account|個人帳戶) ·/ }).click()
  await page.getByRole('button', { name: /^(Project|專案)$/ }).click()
  await page.getByRole('button', { name: new RegExp(title) }).click()
  await expect(page.locator('input[readonly]')).toHaveValue(groupId)
  await page.getByRole('button', { name: /^(Bind group|綁定群組)$/ }).click()
  await expect(page.locator('code').filter({ hasText: groupId })).toBeVisible()
  expect(
    (await api(page, endpoint, { expectedSubject, action: 'inspect', resource })).body.bindings,
  ).toMatchObject([{ groupId }])
  const work = { expectedSubject, action: 'group-work', resource, groupId }
  await page.goto('/home?line=report&groupId=' + groupId)
  await page.getByRole('button', { name: new RegExp(title) }).click()
  await page.getByRole('spinbutton').fill('100')
  await page.locator('input[name=note]').fill('ready for delivery')
  await page.getByRole('button', { name: /^(Report progress|填報進度)$/ }).click()
  await expect(page.getByText('ready for delivery')).toBeVisible()
  const current = await api(page, endpoint, work)
  expect(current.body.work).toMatchObject({ version: 1, stage: 'reported', percent: 100 })
  const transition = (step: string, version: number) =>
    api(page, endpoint, {
      ...work,
      change: { revision: current.body.revision, version, step, note: step },
    })
  expect((await transition('accept', 1)).code).toBe(409)
  expect((await transition('deliver', 1)).code).toBe(200)
  expect((await transition('deliver', 1)).code).toBe(409)
  expect((await transition('check', 2)).code).toBe(200)
  expect((await transition('accept', 3)).body.work.stage).toBe('accepted')
  expect(
    (await api(page, endpoint, { expectedSubject, action: 'remove', resource, groupId })).code,
  ).toBe(200)
  expect((await bind()).code).toBe(409)
  expect((await api(page, endpoint, work)).code).toBe(404)
})
