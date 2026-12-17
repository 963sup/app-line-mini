import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, globSync, lstatSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

void test('純測試與隔離測試分組完整且互斥', () => {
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
    integration.includes(
      'src/contexts/account/tests/application/directory/search-resources.test.ts',
    ),
  )
  assert.deepEqual([...pure, ...integration].sort(), all)
  assert.deepEqual(list('all'), all)
})

void test('驗收能力獨立且不存在本機全量入口', () => {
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

void test('Playwright 具名命令依責任選測，CI 只組合既有互斥入口', () => {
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
  const job = (name) => workflow.split(`\n  ${name}:\n`)[1].split(/\n {2}[\w-]+:\n/)[0]
  assert.match(workflow, /^ {2}push:\n {4}branches: \[work\]$/m)
  const eligibility =
    "if: github.event_name != 'pull_request' || github.event.pull_request.draft == false"
  assert.ok(job('static').includes(eligibility))
  assert.ok(job('e2e').includes(eligibility))
  assert.doesNotMatch(job('e2e'), /^ {4}needs:/m)
  const browser = job('e2e')
  // One file set and its complement partition shared cases, including new specs.
  const selections = [...browser.matchAll(/^ +selection: '([^']*)'$/gm)].map((match) => match[1])
  assert.deepEqual(selections.sort(), ['', '--test-list', '--test-list-invert'])
  const list = '.github/playwright-shared-2.txt'
  const files = readFileSync(new URL(list, root), 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
  assert.ok(files.length > 0)
  assert.equal(new Set(files).size, files.length)
  for (const file of files) {
    assert.match(file, /^(browser|integration|e2e)\/[\w-]+\.spec\.ts$/)
    assert.ok(existsSync(new URL('tests/' + file, root)), file)
  }
  assert.ok(browser.includes("if: matrix.selection != ''"))
  assert.ok(browser.includes("if: matrix.selection == ''"))
  assert.ok(browser.includes('SELECTION: ' + '$' + '{{ matrix.selection }}'))
  assert.ok(
    browser.includes('run: ' + wrap('--grep-invert @isolated --workers=1 $SELECTION ' + list)),
  )
  assert.ok(browser.includes('run: pnpm test:playwright:isolated'))
  assert.match(job('regression'), /^ {4}if: always\(\)$/m)
  assert.match(
    job('regression'),
    /^ {4}needs: \[static, build, integration, firebase, e2e, rich-menu\]$/m,
  )
})
