import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveConfig } from 'vite'
import config from '../../vite.config.ts'

void test('真機開發保留鎖定版 Vite 的檔案保護及本機資料排除', async (t) => {
  const previous = process.env.LINE_DEV_ORIGIN
  process.env.LINE_DEV_ORIGIN = 'https://line-development.invalid'
  t.after(() => {
    if (previous === undefined) delete process.env.LINE_DEV_ORIGIN
    else process.env.LINE_DEV_ORIGIN = previous
  })
  const defaults = await resolveConfig({ configFile: false, envDir: false }, 'serve')
  assert.ok(typeof config === 'function')
  const development = await config({ command: 'serve', mode: 'line-development' })
  for (const pattern of [...defaults.server.fs.deny, '**/.data/**', '**/firebase-export-*/**']) {
    assert.ok(development.server?.fs?.deny?.includes(pattern), pattern)
  }
})
