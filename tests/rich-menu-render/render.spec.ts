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
