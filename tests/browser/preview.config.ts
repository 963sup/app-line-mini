import { defineConfig } from '@playwright/test'
import { basePort, previewOrigin } from '../../mocks/line/simulator/ports.ts'

export default defineConfig({
  testDir: '.',
  testMatch: 'build-smoke.spec.ts',
  outputDir: '../../.data/verification/build-smoke',
  webServer: {
    cwd: process.cwd(),
    command: `pnpm exec vite preview --bypass-lock --host 127.0.0.1 --port ${basePort + 1} --strictPort`,
    url: previewOrigin + '/_shell.html',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
