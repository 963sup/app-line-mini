import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { gridMenu, isGrid, size } from '../../src/integrations/line/messaging/rich-menu/grid.ts'

test('從版本化設定產生正式 Rich Menu', async ({ page }) => {
  const source: unknown = JSON.parse(await readFile('src/integrations/line/messaging/rich-menu/rich-menu.json', 'utf8'))
  if (!isGrid(source)) throw new Error('Invalid Rich Menu config')
  const expected = gridMenu(source)
  await page.goto('/rich-menu')
  async function exported(button: string) {
    const pending = page.waitForEvent('download')
    await page.getByRole('button', { name: button, exact: true }).click()
    return readFile((await (await pending).path())!)
  }
  const json = await exported('匯出 LINE JSON')
  expect(JSON.parse(json.toString())).toEqual(expected)
  expect(json.equals(await readFile('dist/rich-menu/menu.json'))).toBe(true)
  const png = await exported('匯出 PNG')
  expect(png.equals(await readFile('dist/rich-menu/menu.png'))).toBe(true)
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size.width, size.height])
})
