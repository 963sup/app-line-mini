import '../../mocks/firebase/require-emulators.ts'
import { existsSync } from 'node:fs'
import { chromium, defineConfig } from '@playwright/test'

const port = Number(process.env.FIREBASE_TEST_PORT ?? 5181)
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('Invalid FIREBASE_TEST_PORT')
const baseURL = 'http://127.0.0.1:' + port
export default defineConfig({
  testDir: '.',
  outputDir: '../../.data/firebase/test-results',
  testMatch: 'projects.spec.ts',
  use: {
    baseURL,
    // Assertions use the Traditional Chinese UI, regardless of runner browser locale.
    locale: 'zh-TW',
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (!existsSync(chromium.executablePath()) && existsSync('/usr/bin/chromium')
          ? '/usr/bin/chromium'
          : undefined),
    },
  },
  webServer: {
    cwd: process.cwd(),
    // Start fixtures and the app inside the Emulator owned by the enclosing test command.
    command: `pnpm test:serve --port ${port}`,
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
