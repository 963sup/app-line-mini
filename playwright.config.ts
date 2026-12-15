import './mocks/firebase/require-emulators.ts'
import { existsSync } from 'node:fs'
import { chromium, defineConfig } from '@playwright/test'
import { appOrigin as url, basePort } from './mocks/line/simulator/ports.ts'

const systemChromium = '/usr/bin/chromium'
const executablePath =
  process.env.CHROMIUM_PATH ||
  (!existsSync(chromium.executablePath()) && existsSync(systemChromium)
    ? systemChromium
    : undefined)

const local = {
  LINE_CHANNEL_SECRET: '',
  LINE_CHANNEL_ACCESS_TOKEN: '',
}
export default defineConfig({
  // The main runner covers three disjoint responsibilities; path filters select one locally.
  testDir: 'tests',
  testIgnore: '**/build-smoke.spec.ts',
  testMatch: ['**/browser/*.spec.ts', '**/e2e/*.spec.ts', '**/integration/*.spec.ts'],
  forbidOnly: Boolean(process.env.CI),
  // Local full-suite execution includes shared mutable state and remains serial.
  // CI selects the proven @isolated cases on a separate runner before overriding workers.
  workers: 1,
  reporter: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE
    ? [['line'], ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE }]]
    : [['list']],
  use: { baseURL: url, locale: 'zh-TW', launchOptions: { executablePath } },
  webServer: {
    // Start fixtures and the app inside the Emulator owned by the enclosing test command.
    command: `pnpm test:serve --port ${basePort}`,
    url,
    // Cold runs seed Firebase and compile the first page before Playwright starts a test.
    timeout: 180_000,
    env: local,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
