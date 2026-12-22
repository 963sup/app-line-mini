import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import '../../mocks/firebase/firebase-require-emulators.mock.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { stableTupleKey } from '../../src/infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { api, login, repositoryOwnerName } from './e2e-actors.fixture'

test('history alone cannot advertise ending a break before its current start', async ({ page }) => {
  const subject = await login(page, 'Local owner')
  await repositoryOwnerName(subject)
  const created = await api(page, '/api/user/repos', {
    name: 'interval-' + randomUUID().slice(0, 8),
    requestId: randomUUID(),
  })
  expect(created.code).toBe(201)
  const repositoryId = created.body.repository.id
  const path = '/repositories/' + subject + '/' + repositoryId + '/actions/activity'
  const panel = page
    .locator('details')
    .filter({
      has: page.getByText(/^(Participation and requests|人力參與與申請)$/),
    })
    .first()
  const start = panel.locator('[data-operation-id="resource.human.startBreak"]')
  const end = panel.locator('[data-operation-id="resource.human.endBreak"]')
  const refresh = panel.locator('[data-operation-id="resource.human.list"]')
  async function open() {
    await page.goto(path)
    await page.getByText(/^(Participation and requests|人力參與與申請)$/).click()
    await expect(refresh).toBeVisible()
    await expect(refresh).toBeEnabled()
  }
  await open()
  await expect(start).toBeEnabled()
  await start.click()
  await expect(end).toBeEnabled()

  // A new private Emulator fixture, not a production repair: current pointer still exists
  // but its recorded start is beyond this evaluation time.
  const root = adminFirestore()
    .collection('humanParticipation')
    .doc(stableTupleKey([subject, repositoryId, 0]))
  const pointer = root.collection('active').doc(stableTupleKey([subject, 'break']))
  const id = (await pointer.get()).get('id') as string
  expect(id).toMatch(/^[a-f0-9]{64}$/)
  const record = root.collection('records').doc(id)
  const original = (await record.get()).get('from') as number
  await record.update({ from: Date.now() + 3_600_000 })
  try {
    await open()
    await expect(start).toHaveCount(0)
    await expect(end).toHaveCount(0)
    expect((await pointer.get()).get('id')).toBe(id)
    expect((await record.get()).get('status')).toBe('open')
  } finally {
    await record.update({ from: original })
  }
  await refresh.click()
  await expect(end).toBeEnabled()
  await end.click()
  await expect(start).toBeEnabled()
  await expect.poll(async () => (await pointer.get()).exists).toBe(false)
  expect((await record.get()).get('status')).toBe('closed')
})
