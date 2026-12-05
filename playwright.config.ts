import { existsSync } from 'node:fs'
import { chromium, defineConfig } from '@playwright/test'

const systemChromium = '/usr/bin/chromium'
const executablePath =
  process.env.CHROMIUM_PATH ||
  (!existsSync(chromium.executablePath()) && existsSync(systemChromium)
    ? systemChromium
    : undefined)
import {
  appOrigin as url,
  fixtureOrigin,
  builtOrigin,
  basePort,
} from './mocks/line/simulator/ports.ts'
const local = {
  VITE_LIFF_ID: '',
  LINE_LOGIN_CHANNEL_ID: '',
  LINE_CHANNEL_SECRET: '',
  LINE_CHANNEL_ACCESS_TOKEN: '',
}
export default defineConfig({
  testDir: 'tests/browser',
  testMatch: '*.spec.ts',
  workers: 2,
  use: { baseURL: url, launchOptions: { executablePath } },
  webServer: [
    {
      command: 'pnpm dev',
      url,
      env: { ...local, LINE_WORKSPACE_PORT: String(basePort) },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    },
    {
      command: 'node mocks/line/simulator/start-fixture.ts',
      url: fixtureOrigin,
      env: { ...local, LINE_MOCK_APP_ORIGIN: fixtureOrigin },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    },
    {
      command: 'node mocks/line/simulator/start-fixture.ts --built',
      url: builtOrigin + '/_shell.html',
      env: { ...local, LINE_CHANNEL_SECRET: 'fixture-only' },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    },
  ],
})
