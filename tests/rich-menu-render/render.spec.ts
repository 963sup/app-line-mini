import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { readFile, rm } from 'node:fs/promises'
import {
  gridMenu,
  isGrid,
  size,
} from '../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts'

test('從版本化設定產生正式 Rich Menu', async ({ page }, testInfo) => {
  const output = testInfo.outputPath('cli')
  try {
    execFileSync(process.execPath, ['scripts/line/rich-menu.ts', 'render'], {
      env: { ...process.env, RICH_MENU_RENDER_DIR: output },
      stdio: 'inherit',
    })
    const source: unknown = JSON.parse(
      await readFile(
        'src/infrastructure/integrations/line/messaging/rich-menu/rich-menu.json',
        'utf8',
      ),
    )
    if (!isGrid(source)) throw new Error('Invalid Rich Menu config')
    const expected = gridMenu(source)
    await page.goto('/rich-menu')
    await page.getByRole('button', { name: '六格選單', exact: true }).click()
    async function exported(button: string) {
      const pending = page.waitForEvent('download')
      await page.getByRole('button', { name: button, exact: true }).click()
      return readFile((await (await pending).path())!)
    }
    const json = await exported('匯出 LINE JSON')
    expect(JSON.parse(json.toString())).toEqual(expected)
    expect(json.equals(await readFile(join(output, 'menu.json')))).toBe(true)
    const png = await exported('匯出 PNG')
    expect(png.equals(await readFile(join(output, 'menu.png')))).toBe(true)
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size.width, size.height])
  } finally {
    await rm(output, { recursive: true, force: true })
  }
})

test('原生頁籤切換、六格編輯與 PNG 匯出共用 LINE 熱區', async ({ page }) => {
  const { nativeMenus } =
    await import('../../src/infrastructure/integrations/line/messaging/rich-menu/native-menu.ts')
  const { miniAppUrl } = await import('../../src/infrastructure/integrations/line/mini-app/url.ts')
  const menus = nativeMenus(miniAppUrl())
  // Previous native drafts cannot restore obsolete default tabs after this revision.
  await page.addInitScript(() => {
    localStorage.setItem('line-rich-menu:native-v1', JSON.stringify({ pages: [], index: 0 }))
  })
  await page.goto('/rich-menu')
  for (const [index, title] of ['業務', '日常', '服務'].entries()) {
    await page.getByRole('button', { name: title, exact: true }).click()
    await expect(page.getByRole('button', { name: /^編輯第/ })).toHaveCount(6)
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: '匯出 LINE JSON', exact: true }).click()
    const bytes = await readFile((await (await download).path())!)
    expect(JSON.parse(bytes.toString())).toEqual(menus[index + 1].definition)
  }
  await page.getByRole('button', { name: '編輯第 6 格：紀錄', exact: true }).click()
  await expect(page.getByLabel('功能名稱')).toHaveValue('紀錄')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '匯出 PNG', exact: true }).click()
  const png = await readFile((await (await download).path())!)
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2500, 1686])
  expect(png.length).toBeLessThanOrEqual(1024 * 1024)
})
