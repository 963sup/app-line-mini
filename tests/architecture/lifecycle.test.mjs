import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

test('建立上下文、替換輸出 adapter，並驗證公開契約演進的影響', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'ddd-lifecycle-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const save = (path, content) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true })
    writeFileSync(join(cwd, path), content)
  }
  const read = path => readFileSync(join(cwd, path), 'utf8')
  const local = path => fileURLToPath(new URL(path, import.meta.url))
  const run = (cmd, ...args) => spawnSync(cmd, args, { cwd, encoding: 'utf8' })
  function pass(result) {
    assert.equal(result.status, 0, result.stdout + result.stderr)
  }
  const init = name => run(process.execPath, local('../../scripts/generate/context.ts'), name)
  const compile = () => run(local('../../node_modules/.bin/tsc'), '-p', 'tsconfig.json')
  const check = () => run(process.execPath, local('../../scripts/verify/architecture.ts'), 'src/contexts')
  const producer = 'src/contexts/producer'
  const consumer = 'src/contexts/consumer'

  pass(init('producer'))
  const strategy = 'docs/architecture/strategy.md'
  const original = read(strategy) + '\n已確認的願景\n'
  save(strategy, original)
  pass(init('consumer'))
  assert.equal(read(strategy), original)
  save(producer + '/language.md', '# 已確認的領域詞彙')
  pass(init('producer'))
  assert.equal(read(producer + '/language.md'), '# 已確認的領域詞彙')
  for (const file of ['subdomains.md', 'context-map.md', 'decisions/README.md']) {
    assert.ok(read('docs/architecture/' + file).trim())
  }
  assert.ok(read(consumer + '/language.md').trim())

  save('package.json', '{"type":"module"}')
  save('tsconfig.json', JSON.stringify({
    compilerOptions: { strict: true, noEmit: true, target: 'ES2022', module: 'NodeNext', allowImportingTsExtensions: true },
    include: ['src'],
  }))
  save(producer + '/domain/policies/threshold.ts', 'export const qualifies = (value: number) => value >= 5')
  save(producer + '/application/ports/out/source.ts', 'export type Source = () => number')
  save(producer + '/application/queries/evaluate.ts', [
    "import type { Source } from '../ports/out/source.ts'",
    "import { qualifies } from '../../domain/policies/threshold.ts'",
    'export const evaluate = (read: Source) => () => qualifies(read())',
  ].join('\n'))
  save(producer + '/adapters/out/persistence/source.ts', 'export const low = () => 1; export const high = () => 7')
  function publish(field) {
    save(producer + '/contracts/index.ts', `export type Evaluate = () => { ${field}: boolean }`)
    save(producer + '/composition/wire.ts', [
      "import type { Evaluate } from '../contracts/index.ts'",
      "import { evaluate } from '../application/queries/evaluate.ts'",
      "import { low, high } from '../adapters/out/persistence/source.ts'",
      `export const wire = (upper: boolean): Evaluate => () => ({ ${field}: evaluate(upper ? high : low)() })`,
    ].join('\n'))
  }
  function consume(field) {
    save(consumer + '/adapters/out/external-services/translate.ts', [
      "import type { Evaluate } from '../../../../producer/contracts/index.ts'",
      `export const translate = (query: Evaluate) => query().${field}`,
    ].join('\n'))
  }
  save('exercise.mjs', [
    "import assert from 'node:assert/strict'",
    "import { wire } from './src/contexts/producer/composition/wire.ts'",
    "import { translate } from './src/contexts/consumer/adapters/out/external-services/translate.ts'",
    'assert.equal(translate(wire(false)), false)',
    'assert.equal(translate(wire(true)), true)',
  ].join('\n'))

  publish('eligible')
  consume('eligible')
  pass(check())
  pass(compile())
  pass(run(process.execPath, 'exercise.mjs'))

  publish('qualified')
  const broken = compile()
  assert.notEqual(broken.status, 0)
  assert.match(broken.stdout + broken.stderr, /consumer.*translate\.ts.*eligible/)
  consume('qualified')
  pass(compile())
  pass(check())
  pass(run(process.execPath, 'exercise.mjs'))
})
