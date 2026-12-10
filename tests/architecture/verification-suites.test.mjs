import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { globSync, lstatSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

test('純測試與隔離測試分組完整且互斥', () => {
  const cwd = fileURLToPath(new URL('../../', import.meta.url))
  const all = globSync(['src/**/*.test.{ts,mjs,js}', 'tests/**/*.test.{ts,mjs,js}'], { cwd })
    .filter((file) => lstatSync(new URL(file, new URL('../../', import.meta.url))).isFile())
    .map((file) => file.replaceAll('\\', '/'))
    .sort()
  function list(suite) {
    const result = spawnSync(process.execPath, ['scripts/verify/node.mjs', suite, '--list'], {
      cwd,
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    const files = result.stdout.trim().split('\n')
    assert.ok(files.length && files[0], '測試分組不得為空')
    return files
  }
  const pure = list('pure')
  const integration = list('integration')
  assert.ok(pure.includes('tests/architecture/verification-suites.test.mjs'))
  assert.ok(
    integration.includes('src/contexts/explore/tests/application/search/search-resources.test.ts'),
  )
  assert.deepEqual([...pure, ...integration].sort(), all)
  assert.deepEqual(list('all'), all)
})
