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
  const tabs = page.getByRole('navigation', { name: '儲存庫設定' })
  const addressTab = tabs.getByRole('link', { name: '地址與座標', exact: true })
  await expect(page.getByRole('button', { name: '新增地址' })).toHaveCount(0)
  await expect(tabs.getByRole('link')).toHaveText(['一般', '存取權限', '進階管理'])
  await tabs.getByText('應用程式整合').click()
  await expect(tabs.getByRole('link')).toHaveText([
    '一般',
    '存取權限',
    '進階管理',
    '地址與座標',
    '打卡圍籬',
    'LINE 群組',
  ])
  const metadata = page.getByText('主題、屬性與範本', { exact: true })
  const topics = page.getByLabel('主題（以逗號分隔）')
  await expect(topics).toHaveCount(0)
  await metadata.click()
  await topics.fill('draft')
  await metadata.click()
  await expect(topics).toBeHidden()
  await metadata.click()
  await expect(topics).toHaveValue('draft')
  await page.getByRole('button', { name: '儲存主題' }).click()
  await expect(page.getByText('draft', { exact: true })).toBeVisible()
  const properties = page.getByLabel('自訂屬性（每行填寫一組名稱=值）')
  await properties.fill('stage=ready')
  await page.getByRole('button', { name: '儲存屬性' }).click()
  await expect(page.locator('dd').filter({ hasText: 'ready' })).toBeVisible()
  await page.reload()
  await metadata.click()
  await expect(topics).toHaveValue('draft')
  await expect(properties).toHaveValue('stage=ready')
  await tabs.getByText('應用程式整合').click()
  await tabs.getByRole('link', { name: '打卡圍籬', exact: true }).click()
  await expect(page.getByRole('button', { name: '編輯圍籬' })).toBeDisabled()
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
  await tabs.getByRole('link', { name: '存取權限' }).click()
  await page.getByRole('switch', { name: '儲存庫可見性' }).click()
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
  await tabs.getByText('應用程式整合').click()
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
  const address = page.getByRole('textbox', { name: '儲存庫地址' })
  const center = page.getByRole('textbox', { name: '位置座標（緯度、經度）' })
  const street = '臺北市信義區市府路 1 號'
  await address.fill(street)
  await page
    .getByRole('list', { name: '地址建議' })
    .getByRole('button', { name: /市府路/ })
    .click()
  await expect(center).toHaveValue('25.034000, 121.565500')
  await address.fill(street + ' ')
  await expect(center).toHaveValue('')
  await address.fill(street)
  await page.getByRole('button', { name: '從地圖選址' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-searched-address', street)
  await expect(page.getByRole('status').filter({ hasText: '25.034000, 121.565500' })).toBeVisible()
  await page.getByLabel('Google 地圖選址').click()
  await page.getByRole('button', { name: '使用這個位置' }).click()
  await expect(address).toHaveValue(street)
  await expect(center).toHaveValue('25.033000, 121.565400')
  await page.getByRole('button', { name: '儲存地址' }).click()
  await expect(page.getByText(street, { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText(street, { exact: true })).toBeVisible()
  await page.getByRole('link', { name: '打卡圍籬', exact: true }).click()
  await page.getByRole('button', { name: '編輯圍籬' }).click()
  await page.getByRole('checkbox', { name: '啟用打卡圍籬' }).check()
  const radius = page.getByRole('spinbutton', { name: '半徑（公尺）' })
  await radius.fill('650')
  await page.getByRole('button', { name: '預覽打卡範圍' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-preview-radius', '650')
  await expect(page.getByRole('button', { name: '使用這個位置' })).toHaveCount(0)
  await page.getByRole('button', { name: '儲存圍籬' }).click()
  await expect(page.getByText('打卡半徑 650 公尺')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: '編輯圍籬' }).click()
  await expect(radius).toHaveValue('650')
  await page.getByRole('link', { name: '地址與座標', exact: true }).click()
  await page.getByRole('button', { name: '編輯地址' }).click()
  await expect(center).toHaveValue('25.033000, 121.565400')
  await center.fill('')
  await expect(page.getByRole('button', { name: '儲存地址' })).toBeDisabled()
})

test('打卡圍籬獨立儲存，清空地址不會繞過限制，停用仍保留座標', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const headers = { origin }
  await loginThroughWorkspace(page, origin)
  const ownerId = await readAccountId(page.request, origin)
  const created = await page.request.post('/api/repository/', {
    headers,
    data: { ownerId, name: 'Fence-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { id } = (await created.json()).repository
  const path = '/repositories/' + ownerId + '/' + id + '/settings'
  const location = {
    id,
    action: 'set-address',
    address: '臺北',
    addressCenter: '25,121',
    addressRadiusMeters: 500,
  }
  expect(
    (await page.request.post('/api/repository/manage', { headers, data: location })).ok(),
  ).toBe(true)
  await page.goto(path + '?panel=address')
  await page.getByRole('button', { name: '編輯地址' }).click()
  const address = page.getByRole('textbox', { name: '儲存庫地址' })
  await address.fill('')
  await expect(page.getByRole('button', { name: '儲存地址' })).toBeDisabled()
  await expect(page.getByRole('checkbox', { name: '啟用打卡圍籬' })).toHaveCount(0)
  await address.fill('臺北辦公室')
  await expect(page.getByLabel('位置座標（緯度、經度）')).toHaveValue('25,121')
  await expect(page.getByRole('button', { name: '儲存地址' })).toBeDisabled()
  await page.getByRole('checkbox', { name: '確認沿用這組座標' }).check()
  await page.getByRole('button', { name: '儲存地址' }).click()
  await expect(page.getByRole('button', { name: '編輯地址' })).toBeVisible()
  await page.getByRole('link', { name: '打卡圍籬', exact: true }).click()
  await expect(page).toHaveURL(/settings\?panel=geofence$/)
  await expect(page.getByText('打卡半徑 500 公尺')).toBeVisible()
  await page.getByRole('button', { name: '編輯圍籬' }).click()
  await expect(address).toHaveCount(0)
  const radius = page.getByRole('spinbutton', { name: '半徑（公尺）' })
  await radius.fill('0')
  await expect(page.getByRole('button', { name: '儲存圍籬' })).toBeDisabled()
  await page.getByRole('checkbox', { name: '啟用打卡圍籬' }).uncheck()
  await page.getByRole('button', { name: '儲存圍籬' }).click()
  await expect(page.getByText('未限制打卡範圍', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('未限制打卡範圍', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: '地址與座標', exact: true }).click()
  await page.getByRole('button', { name: '編輯地址' }).click()
  await expect(address).toHaveValue('臺北辦公室')
  await expect(page.getByLabel('位置座標（緯度、經度）')).toHaveValue('25,121')
  await address.fill('尚未儲存的草稿')
  expect(
    (
      await page.request.post('/api/repository/manage', {
        headers,
        data: { ...location, address: '其他人變更', addressRadiusMeters: null },
      })
    ).ok(),
  ).toBe(true)
  await page.getByRole('button', { name: '重新整理', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: '設定已由其他操作更新' })).toBeVisible()
  await expect(address).toHaveValue('尚未儲存的草稿')
  await expect(page.getByRole('button', { name: '儲存地址' })).toBeDisabled()
  await page.getByRole('button', { name: '取消', exact: true }).click()
  await expect(page.getByText('其他人變更', { exact: true })).toBeVisible()
})
