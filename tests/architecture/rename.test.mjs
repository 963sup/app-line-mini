import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { test } from 'node:test'

void test('native rename previews and guards the same symbol across a re-export', (t) => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'native-rename-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const env = {
    ...process.env,
    GIT_DIR: execFileSync('git', ['rev-parse', '--absolute-git-dir'], { encoding: 'utf8' }).trim(),
    GIT_WORK_TREE: cwd,
    GIT_INDEX_FILE: resolve(cwd, 'index'),
    GIT_OBJECT_DIRECTORY: resolve(cwd, 'objects'),
  }
  mkdirSync(env.GIT_OBJECT_DIRECTORY)
  const write = (file, text) => writeFileSync(resolve(cwd, file), text)
  const read = (file) => readFileSync(resolve(cwd, file), 'utf8')
  write(
    'tsconfig.json',
    JSON.stringify({
      compilerOptions: { strict: true, types: [], module: 'esnext', target: 'es2022' },
    }),
  )
  const declaration = 'export function lookup() { return 1 }'
  const barrel = "export { lookup } from './source'"
  const consumer =
    "import { lookup } from './barrel'\n// 🚀 lookup\nconst pair = [lookup(), lookup(), 'lookup']\nfunction local(lookup:()=>number) { return lookup() }"
  write('source.ts', declaration)
  write('barrel.ts', barrel)
  write('use.ts', consumer)
  execFileSync('git', ['add', '--', 'source.ts', 'barrel.ts', 'use.ts'], { cwd, env })
  const run = (...args) =>
    spawnSync(
      process.execPath,
      [resolve('scripts/dev/rename.ts'), 'source.ts', 'lookup', 'fetchRow', ...args],
      { cwd, env, encoding: 'utf8' },
    )
  const preview = run()
  assert.equal(preview.status, 0, preview.stderr)
  assert.equal(run().stdout, preview.stdout)
  const hash = preview.stdout.match(/SHA256 ([a-f0-9]{64})/)[1]
  const apply = () => run('--apply', hash)
  assert.equal(read('source.ts'), declaration)
  assert.equal(read('barrel.ts'), barrel)
  assert.equal(read('use.ts'), consumer)
  for (const [extra, error] of [
    ['// changed', /Stale plan/],
    ['const fetchRow = 2', /Name collision/],
    ['const holder = {lookup}', /Unsupported reference/],
    ['const bad: string = lookup()', /Stale plan/],
  ]) {
    const changed = consumer + '\n' + extra
    write('use.ts', changed)
    const result = apply()
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, error)
    assert.equal(read('source.ts'), declaration)
    assert.equal(read('barrel.ts'), barrel)
    assert.equal(read('use.ts'), changed)
  }
  assert.match(run().stderr, /TS2322/)
  write('use.ts', consumer)
  const result = apply()
  assert.equal(result.status, 0, result.stderr)
  assert.equal(read('source.ts'), declaration.replace('lookup', 'fetchRow'))
  assert.equal(read('barrel.ts'), barrel.replace('lookup', 'fetchRow'))
  assert.equal(
    read('use.ts'),
    consumer
      .replace('{ lookup }', '{ fetchRow }')
      .replace('lookup(), lookup()', 'fetchRow(), fetchRow()'),
  )
  assert.match(apply().stderr, /Expected one named exported function/)
})
