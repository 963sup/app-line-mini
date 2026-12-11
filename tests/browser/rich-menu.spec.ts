import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('編輯單格後還原草稿並匯出六格圖與 LINE 熱區', async ({ page }) => {
  test.slow()
  await page.goto('/')
  await expect(page.getByRole('button', { name: '使用 LINE 登入', exact: true })).toBeVisible({
    timeout: 30_000,
  })
  await expect(page.getByRole('link', { name: 'Rich Menu', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('link', { name: '業務工具', exact: true }).click()
  await page.getByRole('link', { name: 'LINE 圖文選單編輯器' }).click()
  await expect(page).toHaveURL(/\/rich-menu(?:\?|$)/)
  await page.getByRole('button', { name: '六格選單', exact: true }).click()
  const first = await page.getByRole('button', { name: /編輯第 1 格/ }).getAttribute('aria-label')
  await page.getByRole('button', { name: /編輯第 6 格/ }).click()
  await page.getByLabel('功能名稱').fill('文件辨識')
  await page.getByLabel('點擊動作').selectOption('message')
  await page.getByLabel('訊息內容').fill('辨識')
  await page.getByRole('button', { name: '儲存本機草稿' }).click()
  await page.reload()
  await page.getByRole('button', { name: '六格選單', exact: true }).click()
  await expect(page.getByRole('button', { name: /第 6 格：文件辨識/ })).toBeVisible()
  await expect(page.getByRole('button', { name: first! })).toBeVisible()
  async function exported(label: string) {
    const pending = page.waitForEvent('download')
    await page.getByRole('button', { name: label }).click()
    return readFile((await (await pending).path())!)
  }
  const menu = JSON.parse((await exported('匯出 LINE JSON')).toString())
  expect(menu.areas).toHaveLength(6)
  expect(menu.areas[5]).toEqual({
    bounds: { x: 1666, y: 843, width: 834, height: 843 },
    action: { type: 'message', text: '辨識', label: '文件辨識' },
  })
  const png = await exported('匯出 PNG')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2500, 1686])
})
