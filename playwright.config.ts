import './mocks/firebase/require-emulators.ts'
import { existsSync } from 'node:fs'
import { chromium, defineConfig } from '@playwright/test'

const systemChromium = '/usr/bin/chromium'
const executablePath =
  process.env.CHROMIUM_PATH ||
  (!existsSync(chromium.executablePath()) && existsSync(systemChromium)
    ? systemChromium
    : undefined)
import { appOrigin as url, basePort } from './mocks/line/simulator/ports.ts'

const local = {
  LINE_CHANNEL_SECRET: '',
  LINE_CHANNEL_ACCESS_TOKEN: '',
}
export default defineConfig({
  testDir: 'tests/browser',
  testIgnore: 'build-smoke.spec.ts',
  testMatch: '*.spec.ts',
  // Tests use the same seeded accounts and observe their live access changes.
  workers: Number(process.env.PLAYWRIGHT_WORKERS ?? 1),
  use: { baseURL: url, launchOptions: { executablePath } },
  webServer: {
    command: `pnpm test:workspace --port ${basePort}`,
    url,
    env: local,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
