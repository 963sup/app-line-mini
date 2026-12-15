import { expect, test } from '@playwright/test'
import type { Page, TestInfo } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { readFile, rm } from 'node:fs/promises'
import {
  gridMenu,
  isGrid,
  size,
} from '../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts'

// These expected UI strings are independent of the catalogs under test. Native LINE tile
// content remains Traditional Chinese in both editor languages.
const copy = {
  'zh-TW': {
    grid: '六格選單',
    native: '原生選單',
    json: '匯出 LINE JSON',
    png: '匯出 PNG',
    tile: /^編輯第/,
    records: '編輯第 6 格：紀錄',
    feature: '功能名稱',
  },
  en: {
    grid: 'Six-tile menu',
    native: 'Native menu',
    json: 'Export LINE JSON',
    png: 'Export PNG',
    tile: /^Edit tile /,
    records: 'Edit tile 6: 紀錄',
    feature: 'Feature name',
  },
} as const

async function openEditor(page: Page, testInfo: TestInfo) {
  const locale = testInfo.project.name
  if (locale !== 'zh-TW' && locale !== 'en')
    throw new Error('Explicit Rich Menu test locale required')
  await page.goto('/rich-menu')
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
  await expect(
    page.getByRole('button', { name: copy[locale].native, exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  return copy[locale]
}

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
    const labels = await openEditor(page, testInfo)
    await page.getByRole('button', { name: labels.grid, exact: true }).click()
    await expect(page.getByRole('button', { name: labels.tile })).toHaveCount(6)
    async function exported(button: string) {
      const pending = page.waitForEvent('download')
      await page.getByRole('button', { name: button, exact: true }).click()
      return readFile(await (await pending).path())
    }
    const json = await exported(labels.json)
    expect(JSON.parse(json.toString())).toEqual(expected)
    expect(json.equals(await readFile(join(output, 'menu.json')))).toBe(true)
    const png = await exported(labels.png)
    expect(png.equals(await readFile(join(output, 'menu.png')))).toBe(true)
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size.width, size.height])
  } finally {
    await rm(output, { recursive: true, force: true })
  }
})

test('原生頁籤切換、六格編輯與 PNG 匯出共用 LINE 熱區', async ({ page }, testInfo) => {
  const { nativeMenus } =
    await import('../../src/infrastructure/integrations/line/messaging/rich-menu/native-menu.ts')
  const { miniAppUrl } = await import('../../src/infrastructure/integrations/line/mini-app/url.ts')
  const menus = nativeMenus(miniAppUrl())
  // Previous native drafts cannot restore obsolete default tabs after this revision.
  await page.addInitScript(() => {
    localStorage.setItem('line-rich-menu:native-v1', JSON.stringify({ pages: [], index: 0 }))
  })
  const labels = await openEditor(page, testInfo)
  for (const [index, title] of ['業務', '日常', '服務'].entries()) {
    await page.getByRole('button', { name: title, exact: true }).click()
    await expect(page.getByRole('button', { name: labels.tile })).toHaveCount(6)
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: labels.json, exact: true }).click()
    const bytes = await readFile(await (await download).path())
    expect(JSON.parse(bytes.toString())).toEqual(menus[index + 1].definition)
  }
  await page.getByRole('button', { name: labels.records, exact: true }).click()
  await expect(page.getByLabel(labels.feature)).toHaveValue('紀錄')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: labels.png, exact: true }).click()
  const png = await readFile(await (await download).path())
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2500, 1686])
  expect(png.length).toBeLessThanOrEqual(1024 * 1024)
})
