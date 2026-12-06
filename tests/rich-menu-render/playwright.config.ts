import { existsSync } from 'node:fs'
import { chromium, defineConfig } from '@playwright/test'

const executablePath = process.env.CHROMIUM_PATH ||
  (!existsSync(chromium.executablePath()) && existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)

export default defineConfig({
  testDir: '.', testMatch: 'render.spec.ts',
  use: { baseURL: 'http://127.0.0.1:43220', launchOptions: { executablePath } },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --bypass-lock --mode firebase-local --host 127.0.0.1 --port 43220 --strictPort', cwd: process.cwd(),
    url: 'http://127.0.0.1:43220', reuseExistingServer: false,
  },
})
