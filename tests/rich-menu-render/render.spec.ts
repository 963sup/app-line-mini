import { test, expect } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gridMenu, isGrid, size } from '../../src/integrations/line/messaging/rich-menu/grid.ts'

test('從版本化設定產生正式 Rich Menu', async ({ page }) => {
  const source: unknown = JSON.parse(await readFile('src/integrations/line/messaging/rich-menu/rich-menu.json', 'utf8'))
  if (!isGrid(source)) throw new Error('Invalid Rich Menu config')
  const expected = gridMenu(source)
  const dir = resolve('dist/rich-menu')
  await mkdir(dir, { recursive: true })
  await page.goto('/rich-menu')
  for (const [button, file] of [['匯出 PNG', 'menu.png'], ['匯出 LINE JSON', 'menu.json']]) {
    const pending = page.waitForEvent('download')
    await page.getByRole('button', { name: button, exact: true }).click()
    await (await pending).saveAs(resolve(dir, file))
  }
  expect(JSON.parse(await readFile(resolve(dir, 'menu.json'), 'utf8'))).toEqual(expected)
  const png = await readFile(resolve(dir, 'menu.png'))
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size.width, size.height])
})
