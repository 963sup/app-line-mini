import { existsSync } from 'node:fs'
import { chromium, defineConfig } from '@playwright/test'

const executablePath =
  process.env.CHROMIUM_PATH ||
  (!existsSync(chromium.executablePath()) && existsSync('/usr/bin/chromium')
    ? '/usr/bin/chromium'
    : undefined)

export default defineConfig({
  testDir: '.',
  outputDir: '../../.data/rich-menu/test-results',
  testMatch: 'render.spec.ts',
  // Both locales must satisfy exactly the same source-artifact contract. Do not use the runner's locale.
  workers: 1,
  projects: [
    { name: 'zh-TW', use: { locale: 'zh-TW' } },
    { name: 'en', use: { locale: 'en' } },
  ],
  use: { baseURL: 'http://127.0.0.1:43220', launchOptions: { executablePath } },
  webServer: {
    command:
      'pnpm exec vite --bypass-lock --mode firebase-local --host 127.0.0.1 --strictPort --port 43220',
    cwd: process.cwd(),
    url: 'http://127.0.0.1:43220',
    reuseExistingServer: false,
  },
})
