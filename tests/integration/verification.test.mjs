import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

void test('兩個入口共用授權與意圖，架構和回歸驗收可獨立執行', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'verify-operation-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const local = (path) => fileURLToPath(new URL(path, import.meta.url))
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  const run = (cmd, ...args) =>
    spawnSync(cmd, args, {
      cwd,
      encoding: 'utf8',
      env,
    })
  function ok(result) {
    assert.equal(result.status, 0, result.stdout + result.stderr)
  }
  function save(path, text) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true })
    writeFileSync(join(cwd, path), text)
  }
  save('package.json', JSON.stringify({ type: 'module' }))
  save(
    'tsconfig.json',
    JSON.stringify({
      compilerOptions: { module: 'NodeNext', noEmit: true, allowImportingTsExtensions: true },
      include: ['src'],
    }),
  )
  // TypeScript fixture executes directly in Node 24. Each entrance supplies the same trusted actor shape.
  const tsPath = 'src/contexts/example/application/commands/sample/apply.ts'
  save(
    tsPath,
    `export function apply(actor: string, intent: string, effects: Set<string>) {
    if (actor !== 'allowed') throw new Error('denied')
    effects.add(intent)
  }`,
  )
  save(
    'src/contexts/example/contracts/application.ts',
    "export { apply } from '../application/commands/sample/apply.ts'",
  )
  const operation = 'src/bootstrap/operations/example/apply.server.ts'
  save(
    operation,
    "import { apply } from '../../../contexts/example/contracts/application.ts'\n" +
      'export async function enter(actor: string, input: {event: string; intent: string}, effects: Set<string>) { apply(actor, input.intent, effects) }',
  )
  save(
    'src/bootstrap/operations/example/index.server.ts',
    "export { enter } from './apply.server.ts'",
  )
  const route = 'src/routes/api/sample/route.ts'
  const validRoute = "export { enter } from '../../../bootstrap/operations/example/index.server.ts'"
  save(route, validRoute)
  const spec = 'tests/operation.test.mjs'
  save(
    spec,
    `import assert from 'node:assert/strict'
import { apply } from '../${tsPath}'
import { enter as http } from '../src/routes/api/sample/route.ts'
import { enter as message } from '../${operation}'
const effects = new Set()
assert.throws(() => apply('denied', 'same', effects), /denied/)
assert.equal(effects.size, 0)
await Promise.all([http('allowed', {event:'1',intent:'same'}, effects), message('allowed', {event:'2',intent:'same'}, effects)])
assert.equal(effects.size, 1)
apply('allowed', 'next', effects)
assert.equal(effects.size, 2)`,
  )
  const architecture = () =>
    run(process.execPath, local('../architecture/architecture.ts'), 'src/contexts')
  const verify = () => run(process.execPath, '--test', spec)
  ok(architecture())
  ok(verify())

  save(route, "import '../../../contexts/example/domain/persistence/store.ts'")
  save('src/contexts/example/domain/persistence/store.ts', 'export {}')
  const invalidRoute = architecture()
  assert.notEqual(invalidRoute.status, 0)
  assert.match(invalidRoute.stderr, /persistence\/store/)
  save(route, validRoute)
  rmSync(join(cwd, 'src/contexts/example/domain/persistence/store.ts'))
  save(spec, "throw new Error('expected regression sentinel')")
  const failing = verify()
  assert.notEqual(failing.status, 0)
  assert.match(failing.stdout + failing.stderr, /expected regression sentinel/)
})
