import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'

const systemChromium = '/usr/bin/chromium'
const executablePath =
  process.env.CHROMIUM_PATH ||
  (!existsSync(chromium.executablePath()) && existsSync(systemChromium)
    ? systemChromium
    : undefined)
const browser = await chromium.launch({ executablePath })
try {
  const page = await browser.newPage()
  await page.setContent('<title>Cloud browser check</title>')
  assert.equal(await page.title(), 'Cloud browser check')
  console.log(`Chromium ${browser.version()} 已完成頁面讀取`)
} finally {
  await browser.close()
}
