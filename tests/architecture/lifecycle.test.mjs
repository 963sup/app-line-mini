import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

void test('建立上下文、替換輸出 adapter，並驗證公開契約演進的影響', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'ddd-lifecycle-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const save = (path, content) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true })
    writeFileSync(join(cwd, path), content)
  }
  const local = (path) => fileURLToPath(new URL(path, import.meta.url))
  const run = (cmd, ...args) => spawnSync(cmd, args, { cwd, encoding: 'utf8' })
  function pass(result) {
    assert.equal(result.status, 0, result.stdout + result.stderr)
  }
  const compile = () => run(local('../../node_modules/.bin/tsc'), '-p', 'tsconfig.json')
  const check = () => run(process.execPath, local('./architecture.ts'), 'src/contexts')
  const producer = 'src/contexts/producer'
  const consumer = 'src/contexts/consumer'

  save('package.json', '{"type":"module"}')
  save(
    'tsconfig.json',
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        target: 'ES2022',
        module: 'NodeNext',
        allowImportingTsExtensions: true,
      },
      include: ['src'],
    }),
  )
  save(
    producer + '/domain/threshold/threshold.ts',
    'export const qualifies = (value: number) => value >= 5',
  )
  save(producer + '/application/ports/out/threshold/source.ts', 'export type Source = () => number')
  save(
    producer + '/application/queries/threshold/evaluate.ts',
    [
      "import type { Source } from '../../ports/out/threshold/source.ts'",
      "import { qualifies } from '../../../domain/threshold/threshold.ts'",
      'export const evaluate = (read: Source) => () => qualifies(read())',
    ].join('\n'),
  )
  save(
    'src/infrastructure/persistence/producer/source.ts',
    'export const low = () => 1; export const high = () => 7',
  )
  save(
    producer + '/contracts/application.ts',
    "export { evaluate } from '../application/queries/threshold/evaluate.ts'",
  )
  function publish(field) {
    save(producer + '/contracts/index.ts', `export type Evaluate = () => { ${field}: boolean }`)
    save(
      'src/bootstrap/operations/producer/wire.server.ts',
      [
        "import type { Evaluate } from '../../../contexts/producer/contracts/index.ts'",
        "import { evaluate } from '../../../contexts/producer/contracts/application.ts'",
        "import { low, high } from '../../../infrastructure/persistence/producer/source.ts'",
        `export const wire = (upper: boolean): Evaluate => () => ({ ${field}: evaluate(upper ? high : low)() })`,
      ].join('\n'),
    )
  }
  function consume(field) {
    save(
      consumer + '/application/queries/translation/translate.ts',
      [
        "import type { Evaluate } from '../../../../producer/contracts/index.ts'",
        `export const translate = (query: Evaluate) => query().${field}`,
      ].join('\n'),
    )
  }
  save(
    'exercise.mjs',
    [
      "import assert from 'node:assert/strict'",
      "import { wire } from './src/bootstrap/operations/producer/wire.server.ts'",
      "import { translate } from './src/contexts/consumer/application/queries/translation/translate.ts'",
      'assert.equal(translate(wire(false)), false)',
      'assert.equal(translate(wire(true)), true)',
    ].join('\n'),
  )

  save(
    'src/contexts/context-mapping.json',
    JSON.stringify({ 'consumer/application/queries/translation/translate.ts': ['producer'] }),
  )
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
