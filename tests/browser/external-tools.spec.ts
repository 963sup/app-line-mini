import { expect, test } from '@playwright/test'
import { loginThroughWorkspace, readAccountId } from '../support/browser-firebase.ts'

test('登入後可從工作區查氣象、開啟文件辨識並計算兩點距離', async ({ page, request }) => {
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
  await page.route('**/api/tools/distance?*', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>',
    }),
  )

  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  const catalog = page
    .getByRole('group', { name: 'Tools', exact: true })
    .getByRole('link', { name: '業務工具', exact: true })
  await catalog.click()
  await page.getByRole('link', { name: '氣象', exact: true }).click()
  await page.getByRole('button', { name: '查詢預報' }).click()
  await expect(page.getByText('晴時多雲', { exact: false })).toBeVisible()
  await catalog.click()
  await page.getByRole('link', { name: '辨識', exact: true }).click()
  await expect(page.getByRole('heading', { name: '辨識合約文件' })).toBeVisible()
  await catalog.click()
  await page.getByRole('link', { name: '測距', exact: true }).click()
  await page.getByLabel('起點').fill('25,121')
  await page.getByLabel('終點').fill('26,121')
  await page.getByRole('button', { name: '計算距離' }).click()
  await expect(page.getByRole('status')).toContainText('111.19')
  await expect(page.getByRole('img', { name: 'Google 地圖上的 A、B 兩點與測距連線' })).toBeVisible()
})

test('辨識後可在空儲存庫登錄新合約並下載原始證據', async ({ page, baseURL }) => {
  test.setTimeout(60_000)
  const origin = new URL(baseURL!).origin
  await loginThroughWorkspace(page, origin)
  const ownerId = await readAccountId(page.request, origin)
  const created = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId, name: 'recognition-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  await page.route('**/api/tools/recognition', (route) =>
    route.fulfill({
      json: { title: '辨識合約', partyA: '甲', partyB: '乙', terms: '依驗收結果付款', items: [] },
    }),
  )

  const original = Buffer.from('%PDF-1.4\nRecognition evidence')
  await page.goto('/tools/recognition')
  await page.getByLabel('合約文件', { exact: true }).setInputFiles({
    name: 'original.pdf',
    mimeType: 'application/pdf',
    buffer: original,
  })
  await page.getByRole('button', { name: '辨識文件' }).click()
  await page.getByLabel('合約名稱').fill('核對後的合約')
  await page.getByLabel('目標儲存庫').selectOption(repository.id)
  const submit = page.getByRole('button', { name: '登錄合約' })
  await submit.click()
  await expect(page.getByText('至少需要一項履約標的。')).toBeVisible()
  await page.getByRole('button', { name: '新增履約標的' }).click()
  const item = page.getByRole('group', { name: '履約標的 1', exact: true })
  await item.getByLabel('履約標的', { exact: true }).fill('測試交付')
  await item.getByLabel('數量', { exact: true }).fill('1')
  await item.getByLabel('單位', { exact: true }).fill('件')
  await item.getByLabel('總價（最小貨幣單位）').fill('1000')
  await item.getByLabel('貨幣代碼').fill('TWD')
  await item.getByLabel('交付條件').fill('交付文件')
  await item.getByLabel('驗收條件').fill('確認文件')
  await submit.click()
  await expect(page.getByText('已登錄合約並關聯原始檔案。')).toBeVisible()

  const root = '/repositories/' + encodeURIComponent(ownerId) + '/' + repository.id
  await page.goto(root + '/contracts')
  await page.getByRole('link', { name: '核對後的合約' }).click()
  await expect(page.getByText('測試交付')).toBeVisible()
  const evidence = page.getByRole('link', { name: /^查看檔案版本 / })
  await evidence.click()
  const url = await page.getByRole('link', { name: '下載 original.pdf' }).getAttribute('href')
  const file = await page.request.get(url!)
  expect(file.ok()).toBe(true)
  expect(await file.body()).toEqual(original)
})

test('模板辨識失敗保留草稿，重試結果可修改並儲存', async ({ page, baseURL }) => {
  await loginThroughWorkspace(page, baseURL!)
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
      json: { result: ++attempts === 1 ? { status: 'no-procedures' } : { status: 'ok', template } },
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
})

test('聊天匯入預覽保留段落空行', async ({ page, baseURL }) => {
  await loginThroughWorkspace(page, baseURL!)
  await page.goto('/tools/chat-import')
  await page.getByLabel('選擇 LINE 匯出的 TXT', { exact: false }).setInputFiles({
    name: 'paragraphs.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('2026/12/09\r\n13:05\t作者\t第一段\r\n\r\n第二段\r\n'),
  })
  const body = page.getByRole('listitem').locator('span').filter({ hasText: '第一段' })
  await expect(body).toHaveCSS('white-space', 'pre-wrap')
  expect(await body.textContent()).toBe('第一段\n\n第二段')
})

test('聊天匯入可捲動及篩選第 50 則以後的訊息', async ({ page, baseURL }) => {
  await loginThroughWorkspace(page, baseURL!)
  await page.goto('/tools/chat-import')
  const messages = Array.from({ length: 120 }, (_, index) =>
    index === 119 ? '13:05\t最後一位\t最後一則' : `13:05\t作者\t段落 ${index + 1}`,
  )
  await page.getByLabel('選擇 LINE 匯出的 TXT', { exact: false }).setInputFiles({
    name: 'full-preview.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(['2026/12/09', ...messages].join('\n')),
  })
  await expect(page.getByRole('status').filter({ hasText: '符合 120 則' })).toBeVisible()
  const preview = page.getByRole('region', { name: '可捲動的聊天訊息' })
  await preview.press('End')
  await expect(preview.getByText('最後一則', { exact: true })).toBeInViewport()

  const filter = page.getByRole('searchbox', { name: '篩選訊息' })
  await filter.fill('最後一位')
  await expect(page.getByRole('status').filter({ hasText: '符合 1 則，共 120 則' })).toBeVisible()
  await expect(page.getByText('最後一則', { exact: true })).toBeVisible()
  await filter.fill('沒有這則訊息')
  await expect(page.getByRole('status').filter({ hasText: '符合 0 則' })).toBeVisible()
  await expect(page.getByText('最後一則', { exact: true })).toHaveCount(0)
})
