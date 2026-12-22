import { createHash, randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import '../../mocks/firebase/firebase-require-emulators.mock.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { stableTupleKey } from '../../src/infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { api, callOperation, login, repositoryOwnerName } from './e2e-actors.fixture'

test('organization owner publishes a schedule shared by two repositories and personal checkout stays separate', async ({
  page,
  context,
}) => {
  test.setTimeout(160000)
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 25.033, longitude: 121.565, accuracy: 10 })
  const member = await login(page, 'Local owner')
  const ownerId = 'organization:' + randomUUID()
  expect(
    (
      await callOperation(page, 'owners', {
        action: 'create',
        accountId: ownerId,
        name: 'Org' + randomUUID().slice(0, 8),
      })
    ).status,
  ).toBe('ok')
  const org = await repositoryOwnerName(member, ownerId)
  const created = await api(page, '/api/orgs/' + org + '/repos', {
    name: 'work-' + randomUUID().slice(0, 10),
    requestId: randomUUID(),
  })
  expect(created.code).toBe(201)
  const repositoryId = created.body.repository.id
  const db = adminFirestore()
  const today = Temporal.Now.plainDateISO('Asia/Taipei')
  const dates = [today, today.add({ days: 1 })].map((d) => d.toString())
  const events = dates.map((date) => ({ id: date, name: 'Fixture', date, category: 'observance' }))
  const version = createHash('sha256').update(JSON.stringify(events)).digest('hex')
  const calendarId = 'zh-tw.taiwan#holiday@group.v.calendar.google.com'
  await db.collection('holidayCalendars').doc('google-tw').collection('versions').doc(version).set({
    source: 'google-calendar',
    calendarId,
    version,
    timeZone: 'Asia/Taipei',
    firstDay: dates[0],
    lastDay: dates[1],
    events,
  })
  await db
    .collection('holidayCalendars')
    .doc('google-tw')
    .set({ version, revision: 1, refreshedAt: Date.now() })
  await page.goto('/organizations/' + ownerId + '?section=settings&workspace=' + ownerId)
  const panel = page
    .locator('section')
    .filter({ has: page.locator('input[name="daily"]') })
    .last()
  await panel.locator('select').first().selectOption('rest-day')
  await panel.locator('[name="count"]').fill('2')
  await panel.locator('[name="daily"]').fill('480')
  await panel.locator('[name="period"]').fill('960')
  await expect(panel.locator('[name="calendar"]')).toHaveValue(version)
  const policy = db
    .collection('humanParticipation')
    .doc(stableTupleKey(['organization', ownerId]))
    .collection('workforceMembers')
    .doc(stableTupleKey([member]))
    .collection('periods')
    .doc(dates[0])
  const rule = panel.locator('[name="breakRule"]')
  const save = panel.locator('form').last().locator('button[type="submit"]')
  await rule.evaluate((select) => select.append(new Option('unknown', 'unknown')))
  await rule.selectOption('unknown')
  await save.click()
  await expect(panel.getByText(/Check shifts|請檢查班段/)).toBeVisible()
  expect((await policy.get()).exists).toBe(false)
  await rule.selectOption('deduct-closed')
  await save.click()
  await expect.poll(async () => (await policy.get()).exists).toBe(true)
  const path = '/repositories/' + ownerId + '/' + repositoryId
  await page.goto(path)
  await page.locator('[data-operation-id="repository.activity.checkIn"]').click()
  await page.locator('[data-operation-id="repository.activity.checkOut"]').click()
  const summary = page.getByRole('heading', { name: /簽退工時摘要|Checkout summary/ })
  await expect(summary).toBeVisible()
  await expect(page.getByText(/加班候選|Overtime candidate/, { exact: true }).first()).toBeVisible()
  await expect(page.getByText(/休息日|Rest day/).first()).toBeVisible()
  const other = await api(page, '/api/orgs/' + org + '/repos', {
    name: 'other-' + randomUUID().slice(0, 8),
    requestId: randomUUID(),
  })
  const otherId = other.body.repository.id
  await page.goto('/repositories/' + ownerId + '/' + otherId)
  // Quick confirmation unmounts the command and must keep the exact session on the new screen.
  await page.locator('[data-operation-id="repository.activity.checkIn"]').click()
  await expect(page.locator('[data-operation-id="repository.activity.checkOut"]')).toBeEnabled()
  await page.goto('/quick/participation?action=check-out&repositoryId=' + otherId)
  await page.locator('[data-operation-id="repository.activity.checkOut"]').click()
  await expect(summary).toBeVisible()
  await expect(page.getByText(/^(加班候選|Overtime candidate)$/)).toBeVisible()
  await repositoryOwnerName(member)
  const personal = await api(page, '/api/user/repos', {
    name: 'mine-' + randomUUID().slice(0, 8),
    requestId: randomUUID(),
  })
  await page.goto('/repositories/' + member + '/' + personal.body.repository.id)
  await page.locator('[data-operation-id="repository.activity.checkIn"]').click()
  await page.locator('[data-operation-id="repository.activity.checkOut"]').click()
  await expect(page.locator('[data-operation-id="repository.activity.checkIn"]')).toBeEnabled()
  await expect(summary).toHaveCount(0)
})
