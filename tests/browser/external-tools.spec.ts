import { expect, test } from '@playwright/test'

test('登入後可從工作區查氣象、送出圖片辨識並計算兩點距離', async ({ page, request }) => {
  expect(
    (await request.get('/api/tools/climate?county=%E8%87%BA%E5%8C%97%E5%B8%82')).status(),
  ).toBe(401)
  await page.route('**/api/tools/climate?*', (route) =>
    route.fulfill({
      json: {
        periods: [
          { start: '06:00', end: '18:00', weather: '晴時多雲', min: '20', max: '25', rain: '10' },
        ],
      },
    }),
  )
  await page.route('**/api/tools/recognition', async (route) => {
    expect(route.request().method()).toBe('POST')
    expect(route.request().postData()).toContain('filename="sample.png"')
    await route.fulfill({ json: { text: '辨識結果：一張測試圖片' } })
  })
  await page.route('**/api/tools/distance?*', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>',
    }),
  )

  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('link', { name: '氣象', exact: true }).click()
  await page.getByRole('button', { name: '查詢預報' }).click()
  await expect(page.getByText('晴時多雲', { exact: false })).toBeVisible()
  await page.getByRole('link', { name: '返回工作區' }).click()
  await page.getByRole('link', { name: '辨識', exact: true }).click()
  await page.getByLabel('圖片', { exact: true }).setInputFiles({
    name: 'sample.png',
    mimeType: 'image/png',
    buffer: Buffer.from('sample'),
  })
  await page.getByRole('button', { name: '辨識圖片' }).click()
  await expect(page.getByRole('status')).toHaveText('辨識結果：一張測試圖片')
  await page.getByRole('link', { name: '返回工作區' }).click()
  await page.getByRole('link', { name: '測距', exact: true }).click()
  await page.getByLabel('起點').fill('25,121')
  await page.getByLabel('終點').fill('26,121')
  await page.getByRole('button', { name: '計算距離' }).click()
  await expect(page.getByRole('status')).toContainText('111.19')
  await expect(page.getByRole('img', { name: 'Google 地圖上的 A、B 兩點與測距連線' })).toBeVisible()
})
