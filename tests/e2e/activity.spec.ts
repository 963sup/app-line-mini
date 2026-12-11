import { expect, test } from '@playwright/test'
import {
  loginThroughWorkspace,
  readAccountId,
  scopedTest,
  openScopedPage,
  scopeBrowserContext,
} from '../support/browser-firebase.ts'

scopedTest(
  '組織 Owner 的簽到與簽退受地址圍籬限制，停用後成員可無定位打卡',
  async ({ page, browser, baseURL, actorScope, scope }) => {
    test.setTimeout(60_000)
    const origin = new URL(baseURL!).origin
    const headers = { origin }
    await page.context().grantPermissions(['geolocation'], { origin })
    await page.context().setGeolocation({ latitude: 25.033, longitude: 121.5654, accuracy: 12 })
    await openScopedPage(page, origin, actorScope[0]!)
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
    await page.getByRole('checkbox', { name: '啟用物理圍籬' }).check()
    await expect(page.getByRole('button', { name: '儲存地址' })).toBeDisabled()
    await page.getByRole('textbox', { name: '圍籬中心（經緯度）' }).fill('25.033, 121.5654')
    await page.getByRole('button', { name: '儲存地址' }).click()
    await expect(page.getByText('物理圍籬半徑 500 公尺')).toBeVisible()
    await page.goto(repositoryPath)
    const attendance = page.getByRole('group', { name: '出勤打卡' })
    const checkIn = attendance.getByRole('button', { name: '簽到', exact: true })
    const checkOut = attendance.getByRole('button', { name: '簽退', exact: true })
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
    await page.getByRole('link', { name: 'Insights', exact: true }).click()
    await page
      .getByRole('navigation', { name: 'Repository Insights' })
      .getByRole('link', { name: 'Activity', exact: true })
      .click()
    await expect(page).toHaveURL(/\/insights\/activity$/)
    await page.reload()
    await expect(page.getByText('未簽退', { exact: true })).toBeVisible()
    await expect(page.getByText(/25.033000, 121.565400/)).toBeVisible()
    await page.context().setGeolocation({ latitude: 25.04, longitude: 121.56, accuracy: 8 })
    await checkOut.click()
    await expect(page.getByRole('alert')).toContainText('你目前在打卡範圍外')
    await expect(page.getByText('未簽退', { exact: true })).toBeVisible()
    await page.context().setGeolocation({ latitude: 25.034, longitude: 121.5654, accuracy: 8 })
    await checkOut.click()
    await expect(checkIn).toBeEnabled()
    await expect(checkOut).toBeDisabled()
    await expect(page.getByRole('row').nth(1)).toContainText('25.034000, 121.565400')
    await page.goto(repositoryPath + '/settings?panel=address')
    await page.getByRole('button', { name: '編輯地址' }).click()
    await page.getByRole('checkbox', { name: '啟用物理圍籬' }).uncheck()
    await page.getByRole('button', { name: '儲存地址' }).click()
    await expect(page.getByRole('button', { name: '編輯地址' })).toBeVisible()
    await page.goto(repositoryPath + '/activity')
    await expect(page).toHaveURL(/\/insights\/activity$/)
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
      await memberPage.goto(origin + repositoryPath + '/insights/activity')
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
    } finally {
      await memberContext.close()
    }
  },
)
