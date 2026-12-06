import { expect, test } from '@playwright/test'
import { loginThroughWorkspace, readAccountId } from '../support/browser-firebase.ts'

test('組織 Owner 能從 Attendance 簽到、重載並完成簽退', async ({ page, browser, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const headers = { origin }
  await page.context().grantPermissions(['geolocation'], { origin })
  await page.context().setGeolocation({ latitude: 25.033, longitude: 121.5654, accuracy: 12 })
  await loginThroughWorkspace(page, origin)
  const ownerId = 'organization:' + crypto.randomUUID()
  expect((await page.request.post('/api/account/manage-owners', {
    headers, data: { action: 'create', accountId: ownerId, name: '出勤驗收' },
  })).ok()).toBe(true)
  const repo = await page.request.post('/api/repository/', {
    headers, data: { ownerId, name: 'attendance-' + crypto.randomUUID() },
  })
  expect(repo.ok()).toBe(true)
  const { repository } = await repo.json()
  const repositoryPath = '/repositories/' + encodeURIComponent(ownerId) + '/' + repository.id
  await page.goto(repositoryPath)
  await page.getByRole('link', { name: 'Attendance', exact: true }).click()
  await page.getByRole('button', { name: '簽到', exact: true }).click()
  await expect(page.getByRole('button', { name: '簽退', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('未簽退', { exact: true })).toBeVisible()
  await expect(page.getByText(/25.033000, 121.565400/)).toBeVisible()
  await page.context().setGeolocation({ latitude: 25.04, longitude: 121.56, accuracy: 8 })
  await page.getByRole('button', { name: '簽退', exact: true }).click()
  await expect(page.getByRole('button', { name: '簽到', exact: true })).toBeVisible()
  await expect(page.getByRole('row').nth(1)).toContainText('25.040000, 121.560000')
  const memberContext = await browser.newContext()
  try {
    const memberPage = await memberContext.newPage()
    await loginThroughWorkspace(memberPage, origin, 'Local owner')
    const memberId = await readAccountId(memberPage.request, origin)
    const membership = await page.request.post('/api/iam/change-owner-eligibility', {
      headers, data: { action: 'add-member', accountId: ownerId, expectedVersion: 1, userId: memberId },
    })
    expect(membership.ok()).toBe(true)
    await memberPage.goto(origin + repositoryPath + '/attendance')
    await expect(memberPage.getByText('我的出勤紀錄')).toBeVisible()
    await expect(memberPage.getByText('尚無出勤紀錄。')).toBeVisible()
    await memberPage.getByRole('button', { name: '簽到', exact: true }).click()
    await expect(memberPage.getByRole('button', { name: '簽退', exact: true })).toBeVisible()
    await expect(memberPage.getByText('未取得位置', { exact: true })).toBeVisible()
    await page.getByLabel('成員 ID').fill(memberId)
    await page.getByRole('button', { name: '篩選紀錄' }).click()
    await expect(page.getByRole('row').nth(1)).toContainText(memberId)
    await expect(page.getByRole('row')).toHaveCount(2)
  } finally {
    await memberContext.close()
  }
})
