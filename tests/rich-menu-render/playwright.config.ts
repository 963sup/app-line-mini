import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: '.', testMatch: 'render.spec.ts',
  use: { baseURL: 'http://127.0.0.1:43220', launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  webServer: {
    command: 'pnpm dev --port 43220 --strictPort --bypass-lock', cwd: process.cwd(),
    url: 'http://127.0.0.1:43220', reuseExistingServer: false,
  },
})
