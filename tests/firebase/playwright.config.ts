import { existsSync } from 'node:fs'
import { chromium, defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5181'
export default defineConfig({
  testDir: '.',
  outputDir: '../../.data/firebase/test-results',
  testMatch: 'projects.spec.ts',
  use: {
    baseURL,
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
    command: 'pnpm dev',
    env: { LINE_WORKSPACE_PORT: '5181' },
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
