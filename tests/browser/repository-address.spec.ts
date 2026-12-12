import { expect, test } from '@playwright/test'
import { loginThroughWorkspace, readAccountId } from '../support/browser-firebase.ts'

test('Repository 地址可修改與清除；公開摘要只顯示名稱', async ({ page, request, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const headers = { origin }
  await loginThroughWorkspace(page, origin)
  const ownerId = await readAccountId(page.request, origin)
  const name = 'Address-' + crypto.randomUUID()
  const created = await page.request.post('/api/repository/', { headers, data: { ownerId, name } })
  expect(created.ok()).toBe(true)
  const { id } = (await created.json()).repository
  const target = new URLSearchParams({ ownerId, id })
  const settings = '/repositories/' + ownerId + '/' + id + '/settings'
  await page.goto(settings)
  const tabs = page.getByRole('navigation', { name: 'Repository settings' })
  const addressTab = tabs.getByRole('link', { name: '地址', exact: true })
  await expect(page.getByRole('button', { name: '新增地址' })).toHaveCount(0)
  await addressTab.click()
  await expect(page).toHaveURL(/settings\?panel=address$/)
  await expect(addressTab).toHaveAttribute('aria-current', 'page')
  await page.getByRole('button', { name: '新增地址' }).click()
  const input = page.getByRole('textbox', { name: /儲存庫地址/ })
  await input.fill('  臺北市中山區中山北路一段 1 號  ')
  await page.getByRole('button', { name: '儲存地址' }).click()
  await expect(page.getByText('地址：臺北市中山區中山北路一段 1 號', { exact: true })).toBeVisible()
  await page.reload()
  await expect(addressTab).toHaveAttribute('aria-current', 'page')
  await page.getByRole('button', { name: '編輯地址' }).click()
  await expect(input).toHaveValue('臺北市中山區中山北路一段 1 號')
  await input.fill('新竹市東區光復路 2 號')
  await page.getByRole('button', { name: '儲存地址' }).click()
  await expect(page.getByText('地址：新竹市東區光復路 2 號', { exact: true })).toBeVisible()
  await tabs.getByRole('link', { name: 'General' }).click()
  await page.getByRole('switch', { name: '公開 Repository 摘要' }).click()
  await expect
    .poll(
      async () =>
        await (await request.get('/api/repository/read-public-container?' + target)).json(),
    )
    .toEqual({ status: 'ok', container: { title: name } })
  expect(
    (
      await request.post('/api/repository/manage', {
        headers,
        data: { id, action: 'set-address', address: null },
      })
    ).status(),
  ).toBe(401)
  expect(
    (
      await page.request.post('/api/repository/manage', {
        headers,
        data: { id, action: 'set-address' },
      })
    ).status(),
  ).toBe(400)
  await addressTab.click()
  await page.getByRole('button', { name: '編輯地址' }).click()
  await input.fill('')
  await page.getByRole('button', { name: '儲存地址' }).click()
  await expect(page.getByRole('button', { name: '新增地址' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: '新增地址' })).toBeVisible()
})

test('地圖搜尋地址並確認圍籬中心，儲存後分別重讀地址及座標', async ({ page, baseURL }) => {
  test.skip(!process.env.VITE_GOOGLE_MAPS_BROWSER_KEY, '選址測試需要瀏覽器測試金鑰')
  const origin = new URL(baseURL!).origin
  await page.route('https://maps.googleapis.com/maps/api/js?**', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.google = { maps: { importLibrary: async (library) => library === 'geocoding' ? ({
        Geocoder: class {
          async geocode({ address }) {
            document.body.dataset.searchedAddress = address
            return { results: [{ geometry: { location: { toJSON: () => ({ lat: 25.034, lng: 121.5655 }) } } }] }
          }
        }
      }) : ({
        Circle: class {
          constructor({ radius }) { document.body.dataset.previewRadius = radius }
          setMap() { delete document.body.dataset.previewRadius }
        },
        Map: class {
          constructor(element) { this.element = element }
          setCenter() {}
          setZoom() {}
          addListener(event, callback) {
            const select = () => callback({ latLng: { toJSON: () => ({ lat: 25.033, lng: 121.5654 }) } })
            this.element.addEventListener(event, select)
            return { remove: () => this.element.removeEventListener(event, select) }
          }
        }
      }) } }`,
    }),
  )
  await loginThroughWorkspace(page, origin)
  const ownerId = await readAccountId(page.request, origin)
  const created = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId, name: 'Map-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { id } = (await created.json()).repository
  await page.goto('/repositories/' + ownerId + '/' + id + '/settings?panel=address')
  await page.getByRole('button', { name: '新增地址' }).click()
  await page.getByRole('button', { name: '從地圖選址' }).click()
  await expect(page.getByText('點選地圖上的位置。')).toBeVisible()
  await page.getByLabel('Google 地圖選址').click()
  await page.getByRole('button', { name: '使用這個位置' }).click()
  await expect(page.getByRole('textbox', { name: '儲存庫地址' })).toHaveValue(
    '25.033000, 121.565400',
  )

  await page.reload()
  await page.getByRole('button', { name: '新增地址' }).click()
  const fence = page.getByRole('checkbox', { name: '啟用物理圍籬' })
  await expect(fence).toHaveAttribute('data-slot', 'checkbox')
  await fence.check()
  const address = page.getByRole('textbox', { name: '儲存庫地址' })
  const center = page.getByRole('textbox', { name: '圍籬中心（經緯度）' })
  const street = '臺北市信義區市府路 1 號'
  await address.fill(street)
  const radius = page.getByRole('spinbutton', { name: '半徑（公尺）' })
  await radius.fill('650')
  await page.getByRole('button', { name: '從地圖選址' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-searched-address', street)
  await expect(page.getByRole('status').filter({ hasText: '25.034000, 121.565500' })).toBeVisible()
  await page.getByLabel('Google 地圖選址').click()
  await expect(page.locator('body')).toHaveAttribute('data-preview-radius', '650')
  await page.getByRole('button', { name: '使用這個位置' }).click()
  await expect(address).toHaveValue(street)
  await expect(center).toHaveValue('25.033000, 121.565400')
  await page.getByRole('button', { name: '儲存地址' }).click()
  await expect(page.getByText(street, { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText(street, { exact: true })).toBeVisible()
  await expect(page.getByText('物理圍籬半徑 650 公尺')).toBeVisible()
  await page.getByRole('button', { name: '編輯地址' }).click()
  await expect(radius).toHaveValue('650')
  await expect(center).toHaveValue('25.033000, 121.565400')
  await address.fill('臺北市信義區市府路 2 號')
  await expect(center).toHaveValue('')
  await expect(page.getByRole('button', { name: '儲存地址' })).toBeDisabled()
  await address.fill('')
  await page.getByRole('button', { name: '儲存地址' }).click()
  await expect(page.getByRole('button', { name: '新增地址' })).toBeVisible()
  await page.reload()
  await expect(page.getByText('物理圍籬半徑 650 公尺')).toHaveCount(0)
})
