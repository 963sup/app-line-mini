import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, globSync, lstatSync, readFileSync } from 'node:fs'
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

test('驗收能力獨立且不存在本機全量入口', () => {
  const root = new URL('../../', import.meta.url)
  const { scripts } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
  for (const name of ['verify', 'verify:full', 'check']) assert.ok(!(name in scripts), name)
  assert.equal(existsSync(new URL('scripts/verify/full.ts', root)), false)
  for (const name of [
    'lint',
    'format:check',
    'check:api-docs',
    'check:architecture',
    'test',
    'build',
    'typecheck',
    'check:bundle',
    'check:build-smoke',
    'test:integration',
    'test:e2e',
    'test:api',
    'test:browser',
    'test:playwright',
    'test:playwright:shared',
    'test:playwright:isolated',
    'test:serve',
    'verify:firebase',
    'test:rich-menu-render',
  ])
    assert.equal(typeof scripts[name], 'string', name)
})

test('Playwright 具名命令依責任選測，CI 只組合既有互斥入口', () => {
  const root = new URL('../../', import.meta.url)
  const { scripts } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
  const wrap = (args) =>
    'pnpm firebase:exec "pnpm exec playwright test' + (args ? ' ' + args : '') + '"'
  assert.equal(scripts['test:api'], wrap('tests/integration/'))
  assert.equal(scripts['test:browser'], wrap('tests/browser/'))
  assert.equal(scripts['test:e2e'], wrap('tests/e2e/'))
  assert.equal(scripts['test:playwright'], wrap(''))
  assert.equal(scripts['test:playwright:shared'], wrap('--grep-invert @isolated --workers=1'))
  assert.equal(
    scripts['test:playwright:isolated'],
    wrap('--grep @isolated --workers=2 --fully-parallel'),
  )
  assert.ok(!('verify:browser' in scripts))
  assert.ok(!('test:workspace' in scripts))
  assert.equal(existsSync(new URL('scripts/verify/browser.ts', root)), false)
  const workflow = readFileSync(new URL('.github/workflows/verification.yml', root), 'utf8')
  const job = (name) => workflow.split(`\n  ${name}:\n`)[1].split(/\n  [\w-]+:\n/)[0]
  const eligibility =
    "if: github.event_name == 'workflow_dispatch' || github.event.pull_request.draft == false"
  assert.ok(job('static').includes(eligibility))
  assert.ok(job('e2e').includes(eligibility))
  assert.doesNotMatch(job('e2e'), /^    needs:/m)
  const browser = job('e2e')
  // Native file-level shards cover the shared group without changing its worker isolation.
  const matrix = browser.match(/      matrix:\n        include:\n([\s\S]*?)(?=^    name:)/m)?.[1]
  assert.equal(
    matrix,
    "          - name: shared 1/2\n            shard: '1/2'\n          - name: shared 2/2\n            shard: '2/2'\n          - name: isolated\n            shard: ''\n",
  )
  assert.ok(browser.includes("if: matrix.shard != ''"))
  assert.ok(browser.includes("if: matrix.shard == ''"))
  assert.ok(browser.includes('SHARD: ' + '$' + '{{ matrix.shard }}'))
  assert.ok(browser.includes('run: ' + wrap('--grep-invert @isolated --workers=1 --shard=$SHARD')))
  assert.ok(browser.includes('run: pnpm test:playwright:isolated'))
  assert.match(job('regression'), /^    if: always\(\)$/m)
  assert.match(
    job('regression'),
    /^    needs: \[static, build, integration, firebase, e2e, rich-menu\]$/m,
  )
})
