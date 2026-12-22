import { defineConfig } from '@playwright/test'
import './mocks/firebase/firebase-require-emulators.mock.ts'

if (process.env.LINE_MOCK_PLATFORM_URL || process.env.VERCEL)
  throw new Error('E2E requires its own local simulator')
const port = 15873
/** @public Playwright test loader entry. */
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  reporter: process.env.CI ? [['list'], ['junit', { outputFile: 'test-results/e2e.xml' }]] : 'list',
  timeout: 90000,
  expect: { timeout: 20000 },
  use: {
    baseURL: 'http://127.0.0.1:' + port,
    viewport: { width: 390, height: 844 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command:
      'node --import ./mocks/line/line-start-simulator.mock.ts node_modules/vite/bin/vite.js --mode firebase-local --host 127.0.0.1 --strictPort --port ' +
      port,
    port,
    reuseExistingServer: false,
  },
})
