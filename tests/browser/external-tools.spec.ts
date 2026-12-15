import { expect, test } from '@playwright/test'
import { openScopedPage, readAccountId, scopedTest } from '../support/browser-firebase.ts'

scopedTest(
  '工具移除合約辨識入口，儲存庫位置從目前庫自動取得起點',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(90000)
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    const ownerId = await readAccountId(page.request, origin)
    await expect(page.getByRole('link', { name: /^(測距|氣象|辨識)$/ })).toHaveCount(0)
    async function create(address: string, center: string) {
      const name = 'site-' + crypto.randomUUID()
      const headers = { origin }
      const result = await page.request.post('/api/repository/', {
        headers,
        data: { ownerId, name },
      })
      expect(result.ok()).toBe(true)
      const {
        repository: { id },
      } = await result.json()
      const updated = await page.request.post('/api/repository/manage', {
        headers,
        data: {
          action: 'set-address',
          id,
          address,
          addressCenter: center,
          addressRadiusMeters: null,
        },
      })
      expect(updated.ok()).toBe(true)
      return { id, name }
    }
    const a = await create('臺北市中正區', '25,121')
    const b = await create('宜蘭縣', '26,121')
    await page.goto('/repositories/' + ownerId + '/' + a.id + '/content/documents')
    await expect(page.getByRole('heading', { name: a.name, exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: '儲存庫位置', exact: true })).toHaveCount(0)
    await page.goto('/repositories/' + ownerId + '/' + a.id + '/location')
    await expect(page.getByRole('heading', { name: '氣象', exact: true })).toBeVisible()
    const select = page.getByRole('combobox', { name: 'B · 目的地儲存庫' })
    await expect(select.locator('option', { hasText: a.name })).toHaveCount(0)
    await select.selectOption(b.id)
    await expect(page.getByText(/直線距離 111.19/)).toBeVisible()
    await page.reload()
    await expect(select).toHaveValue('')
    await expect(page.getByText(/直線距離 111.19/)).toHaveCount(0)
    await page.getByRole('link', { name: '設定地址與座標' }).click()
    await page.getByRole('button', { name: '編輯地址' }).click()
    await expect(page.getByLabel('位置座標（緯度、經度）')).toHaveValue('25,121')
    await expect(page.getByRole('checkbox', { name: '啟用打卡圍籬' })).toHaveCount(0)
    await page.getByRole('link', { name: '打卡圍籬', exact: true }).click()
    await expect(page.getByText('未限制打卡範圍', { exact: true })).toBeVisible()
  },
)

scopedTest(
  '模板辨識失敗保留草稿，重試結果可修改並儲存',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    await openScopedPage(page, baseURL!, actorScope[0])
    await page.goto('/tools/templates')
    await page.getByRole('button', { name: '新增模板' }).click()
    const name = page.getByLabel('模板名稱')
    const titles = page.getByLabel('工序名稱')
    await name.fill('手動草稿')
    await titles.fill('手動工序')
    await page.getByRole('button', { name: '從文件辨識' }).click()
    const upload = page.getByLabel('工序文件')
    const recognize = page.getByRole('button', { name: '辨識工序', exact: true })
    let attempts = 0
    const template = { name: '辨識-' + crypto.randomUUID(), titles: ['確認需求', '交付'] }
    await page.route('**/_serverFn/**', async (route) => {
      if (!route.request().postData()?.includes('template-fixture.pdf')) return route.fallback()
      await route.fulfill({
        json: {
          result: ++attempts === 1 ? { status: 'no-procedures' } : { status: 'ok', template },
        },
      })
    })
    await upload.setInputFiles({
      name: 'template-fixture.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\nTemplate fixture'),
    })
    await recognize.click()
    await expect(page.getByText('文件中未辨識到工序。')).toBeVisible()
    await expect(name).toHaveValue('手動草稿')
    await expect(titles).toHaveValue('手動工序')
    await recognize.click()
    await expect(name).toHaveValue(template.name)
    await expect(titles).toHaveValue('確認需求\n交付')
    await expect(titles).toBeFocused()
    await titles.fill('確認需求\n交付並驗收')
    await page.getByRole('button', { name: '儲存模板' }).click()
    await page.getByRole('button', { name: `${template.name} 2 道工序` }).click()
    await expect(page.getByText('交付並驗收', { exact: true })).toBeVisible()
  },
)
