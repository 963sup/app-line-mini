import { expect } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

test('聊天匯入預覽保留段落空行', { tag: '@isolated' }, async ({ page, baseURL, actorScope }) => {
  await openScopedPage(page, new URL('/tools/chat-import', baseURL!).href, actorScope[0]!)
  await page.getByLabel('選擇 LINE 匯出的 TXT', { exact: false }).setInputFiles({
    name: 'paragraphs.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('2026/12/09\r\n13:05\t作者\t第一段\r\n\r\n第二段\r\n'),
  })
  const body = page.getByRole('listitem').locator('span').filter({ hasText: '第一段' })
  await expect(body).toHaveCSS('white-space', 'pre-wrap')
  expect(await body.textContent()).toBe('第一段\n\n第二段')
})

test(
  '聊天匯入可捲動及篩選第 50 則以後的訊息',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    await openScopedPage(page, new URL('/tools/chat-import', baseURL!).href, actorScope[0]!)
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
    await expect(page.getByText('最後一則', { exact: true })).toBeInViewport()
    await filter.clear()
    await expect(preview.getByText('段落 1', { exact: true })).toBeInViewport()
    await preview.press('End')
    await expect(preview.getByText('最後一則', { exact: true })).toBeInViewport()
    await filter.fill('沒有這則訊息')
    await expect(page.getByRole('status').filter({ hasText: '符合 0 則' })).toBeVisible()
    await expect(page.getByText('最後一則', { exact: true })).toHaveCount(0)
  },
)
