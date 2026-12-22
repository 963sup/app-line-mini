import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import '../../mocks/firebase/firebase-require-emulators.mock.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { api, callOperation, login } from './e2e-actors.fixture'

test('personal templates persist and reread only in their own library', async ({
  page,
  browser,
}) => {
  const owner = await login(page, 'Local owner')
  const name = 'Template ' + randomUUID().slice(0, 8)
  await page.goto('/templates')
  await page.getByRole('button', { name: /^(Add template|新增模板)$/ }).click()
  await page.getByRole('textbox', { name: /^(Template name|模板名稱)$/ }).fill(name)
  await page.getByRole('textbox', { name: /^(Procedure name|工序名稱)$/ }).fill('First\nSecond')
  await page.getByRole('button', { name: /^(Save template|儲存模板)$/ }).click()
  await expect(page.getByText(/^(Template saved\.|模板已儲存。)$/)).toBeVisible()
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  const snapshot = await adminFirestore()
    .collection('users')
    .doc(owner)
    .collection('issueTemplates')
    .where('name', '==', name)
    .get()
  expect(snapshot.docs.map((row) => row.data())).toEqual([{ name, titles: 'First\nSecond' }])
  await page.reload()
  await page.getByText(name, { exact: true }).click()
  await expect(page.getByText('First', { exact: true })).toBeVisible()
  await expect(page.getByText('Second', { exact: true })).toBeVisible()
  const other = await browser.newPage()
  try {
    await login(other, 'Local developer')
    await other.goto('/templates')
    await expect(
      other.getByText(/^(Procedure template not saved\.|尚未儲存工序模板。)$/),
    ).toBeVisible()
    await expect(other.getByText(name, { exact: true })).toHaveCount(0)
  } finally {
    await other.close()
  }
})

test('live achievements display a confirmed personal record and clear on removal', async ({
  page,
}) => {
  const uid = await login(page, 'Local owner')
  const badge = 'fixture-' + randomUUID()
  await page.goto('/profile?tab=achievements')
  const heading = page.getByRole('heading', { name: /^(Earned achievements|已取得的成就)$/ })
  await expect(heading).toBeVisible()
  const section = heading.locator('..')
  await expect(section.getByText(/^(No achievements yet|尚未取得成就)$/)).toBeVisible()
  // Synthetic source projection in the isolated demo Emulator; no real account is edited.
  const ref = adminFirestore().collection('users').doc(uid).collection('achievements').doc(badge)
  await ref.create({ earnedAt: Date.now() })
  await expect(section.getByText(badge, { exact: false })).toBeVisible()
  await ref.delete()
  await expect(section.getByText(badge, { exact: false })).toHaveCount(0)
  await expect(section.getByText(/^(No achievements yet|尚未取得成就)$/)).toBeVisible()
})

test('membership change signal rereads the directory without reloading the peer page', async ({
  page,
  browser,
}) => {
  await login(page, 'Local owner')
  await page.goto('about:blank')
  const peer = await browser.newPage()
  try {
    const userId = await login(peer, 'Local developer')
    const accountId = 'organization:' + randomUUID()
    const name = 'Live scope ' + randomUUID().slice(0, 8)
    await expect(
      api(page, '/api/account/ownerships', { action: 'create', accountId, name }),
    ).resolves.toMatchObject({ code: 200, body: { version: 1 } })
    await peer.goto('/profile')
    await expect(peer.getByRole('heading', { name: /^(Profile|個人檔案)$/ })).toBeVisible()
    const link = peer.getByRole('link', { name, exact: true })
    await expect(link).toHaveCount(0)
    const input = { accountId, userId }
    expect(
      await callOperation(page, 'membership', {
        ...input,
        action: 'add-member',
        expectedVersion: 1,
      }),
    ).toMatchObject({ status: 'ok', version: 2 })
    await expect(link.first()).toBeVisible()
    expect(
      await callOperation(page, 'membership', {
        ...input,
        action: 'remove-member',
        expectedVersion: 2,
      }),
    ).toMatchObject({ status: 'ok', version: 3 })
    await expect(link).toHaveCount(0)
  } finally {
    await peer.close()
  }
})
