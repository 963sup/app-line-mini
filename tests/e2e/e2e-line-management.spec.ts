import { randomBytes, randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { api, login } from './e2e-actors.fixture'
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

test('private account shortcuts preserve owner kind through creation, lookup and team forms', async ({
  page,
  request,
}) => {
  test.setTimeout(140000)
  const { actor, scope } = await register(request)
  await login(page, actor.name, scope)
  for (const kind of ['organization', 'enterprise'] as const) {
    const org = kind === 'organization'
    const name = kind + '-' + randomBytes(4).toString('hex')
    await page.goto('/home?line=new-' + kind)
    await page
      .getByRole('button', {
        name: org ? /^(建立組織|Create organization)$/ : /^(建立企業|Create enterprise)$/,
      })
      .click({ timeout: 15000 })
    await page.locator('form input[name="name"]').fill(name)
    await page.getByRole('button', { name: /^(確認建立|Confirm creation)/ }).click()
    await expect(page).toHaveURL(new RegExp('/' + kind + 's/'))
    await page.goto('/home?line=' + kind + 's')
    await expect(page.getByRole('link', { name, exact: true })).toBeVisible()
    await page.goto('/home?line=' + kind + '-team')
    await page.getByRole('link', { name, exact: true }).click()
    await page
      .locator('summary')
      .filter({
        hasText: org
          ? /建立組織團隊|Create organization team/
          : /建立企業團隊|Create enterprise team/,
      })
      .click({ timeout: 15000 })
    const team = 'team-' + randomBytes(4).toString('hex')
    await page.getByRole('textbox', { name: /^(Team name|團隊名稱)$/ }).fill(team)
    await page.getByRole('button', { name: /^(Create team|建立團隊)$/ }).click()
    await expect(page.getByText(team, { exact: true }).first()).toBeVisible()
  }
})

test('project binding needs a fresh group mention and cannot reuse consumed proof', async ({
  page,
  request,
}) => {
  const { actor, scope, envelope } = await register(request)
  const expectedSubject = await login(page, actor.name, scope)
  const groupId = 'C' + randomBytes(16).toString('hex')
  const title = 'project-' + randomBytes(5).toString('hex')
  const created = await api(page, '/api/project/create-project', { title, requestId: randomUUID() })
  expect(created.code).toBe(200)
  const resource = { kind: 'Project', id: created.body.project.id }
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
