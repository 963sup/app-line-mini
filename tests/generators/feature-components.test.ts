import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'

// Authored files in this disposable context supply the operation's rules and real persistence.
// Transport, composition, component contracts and component factories are generated.
test('切片從 HTTP 到值物件、輸出埠及 Firestore；同步保留實作並拒絕所有權衝突', (t) => {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080')
  const projectId = 'demo-test-' + randomBytes(9).toString('hex')
  const cwd = mkdtempSync(join(tmpdir(), 'scaffold-credit-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  function save(file: string, content: string) {
    mkdirSync(dirname(join(cwd, file)), { recursive: true })
    writeFileSync(join(cwd, file), content)
  }
  function run(script: string, ...args: string[]) {
    return spawnSync(process.execPath, [resolve(script), ...args], { cwd, encoding: 'utf8' })
  }
  function ok(result: ReturnType<typeof run>) {
    assert.equal(result.status, 0, result.stdout + result.stderr)
  }

  symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'), 'dir')
  save(
    'src/integrations/http/operation.ts',
    readFileSync('src/integrations/http/operation.ts', 'utf8'),
  )
  save('package.json', '{"type":"module"}')
  const command = {
    context: 'credits',
    operation: 'set-limit',
    title: '設定額度',
    resource: '公開驗收資料',
    kind: 'command',
    actor: 'anonymous',
    audience: 'public',
    permission: '隔離測試入口',
    fallback: '重新讀取',
    domain: false,
    dependency: 'adapter',
    api: ['http'],
    method: 'POST',
    richMenu: false,
    ui: false,
    tests: false,
    productionEnabled: true,
    idempotency: { strategy: 'natural-key', fields: ['id'], meaning: '以識別設定絕對額度' },
    components: [
      { kind: 'value-object', name: 'credit-amount' },
      { kind: 'invariant', name: 'nonnegative-credit' },
      { kind: 'persistence', name: 'credit-storage', port: 'credit-repository' },
    ],
  }
  const root = 'src/contexts/credits/'
  save('input.json', JSON.stringify(command))
  const preview = run('scripts/generate/feature.ts', '--plan', 'input.json')
  ok(preview)
  const plan = JSON.parse(preview.stdout)
  assert.equal(plan.bindings.length, 1)
  assert.ok(plan.create.includes(plan.bindings[0].port))
  assert.ok(!existsSync(join(cwd, root)))
  ok(run('scripts/generate/feature.ts', 'input.json'))
  assert.deepEqual(
    JSON.parse(run('scripts/generate/feature.ts', '--plan', 'input.json').stdout).create,
    [],
  )
  const storage = readFileSync(join(cwd, root, 'adapters/out/credit-storage.server.ts'), 'utf8')
  assert.match(storage, /import type .*credit-repository\.ts/)
  assert.ok(existsSync(join(cwd, root, 'application/ports/out/credit-repository.ts')))
  const read = {
    ...command,
    operation: 'read-limit',
    kind: 'query',
    method: 'GET',
    components: undefined,
    idempotency: undefined,
  }
  save('input.json', JSON.stringify(read))
  ok(run('scripts/generate/feature.ts', 'input.json'))
  const input = `export function parse(value: unknown) {
    if (!value || typeof value !== 'object' || !('id' in value) || typeof value.id !== 'string') throw Error('id')
    return { id: value.id }
  }`
  save(root + 'adapters/in/read-limit.input.ts', input)
  save(
    root + 'adapters/in/set-limit.input.ts',
    `export function parse(value: unknown) {
    if (!value || typeof value !== 'object' || !('id' in value) || typeof value.id !== 'string' ||
      !('limit' in value) || typeof value.limit !== 'number') throw Error('limit')
    return { id: value.id, limit: value.limit }
  }`,
  )
  const port = `import type { CreditRepository } from './credit-repository.ts'
export type Port = CreditRepository<string, { id: string; limit: number }>`
  save(root + 'application/ports/out/set-limit.ts', port)
  save(root + 'application/ports/out/read-limit.ts', "export type { Port } from './set-limit.ts'")
  save(
    root + 'application/commands/set-limit.ts',
    `import type { Port } from '../ports/out/set-limit.ts'
import { defineCreditAmount } from '../../domain/value-objects/credit-amount.ts'
import { assertNonnegativeCredit } from '../../domain/invariants/nonnegative-credit.ts'

const amounts = defineCreditAmount((n: number) => {
  assertNonnegativeCredit(n, v => Number.isSafeInteger(v) && v >= 0)
  return n
}, Object.is)

export async function execute(_actor: unknown, input: { id: string; limit: number }, store: Port) {
  let amount
  try { amount = amounts.create(input.limit) } catch { return { status: 'invalid' } }
  await store.save({ id: input.id, limit: amount.value })
  return { status: 'ok' }
}`,
  )
  save(
    root + 'application/queries/read-limit.ts',
    `import type { Port } from '../ports/out/read-limit.ts'
export async function execute(_actor: unknown, input: { id: string }, store: Port) {
  const credit = await store.find(input.id)
  return credit ? { status: 'ok', credit } : { status: 'not-found' }
}`,
  )
  save(
    'src/integrations/firebase/credits.server.ts',
    `import { Firestore } from 'firebase-admin/firestore'
export const db = new Firestore({ projectId: '${projectId}' })`,
  )
  save(
    root + 'adapters/out/set-limit.server.ts',
    `import { db } from '../../../../integrations/firebase/credits.server.ts'
import type { Port } from '../../application/ports/out/set-limit.ts'
import { createCreditStorage } from './credit-storage.server.ts'
export const store: Port = createCreditStorage(
  async (id: string) => (await db.collection('credits').doc(id).get()).data(),
  async row => { await db.collection('credits').doc(row.id).set(row) },
  row => ({ id: String(row.id), limit: Number(row.amount) }),
  model => ({ id: model.id, amount: model.limit }),
)`,
  )
  save(root + 'adapters/out/read-limit.server.ts', "export { store } from './set-limit.server.ts'")
  // A real process restart separates write and read; no fixture state survives in memory.
  save(
    'write.mjs',
    `import assert from 'node:assert/strict'
import app from './dist/server/server.js'
for (const [limit, status] of [[15, 200], [15, 200], [-2, 400]]) {
 const request = new Request('http://localhost/api/credits/set-limit', { method:'POST', body:JSON.stringify({id:'a', limit}) })
 assert.equal((await app.fetch(request)).status, status)
}`,
  )
  save(
    'read.mjs',
    `import assert from 'node:assert/strict'
import app from './dist/server/server.js'
const get = id => app.fetch(new Request('http://localhost/api/credits/read-limit?id='+id))
assert.deepEqual(await (await get('a')).json(), {status:'ok', credit:{id:'a',limit:15}})
assert.equal((await get('missing')).status,404)`,
  )

  const contract = 'docs/features/credits.set-limit.json'
  const sync = () => run('scripts/generate/sync-feature.ts', 'credits.set-limit')
  ok(sync())
  const portFile = root + 'application/ports/out/credit-repository.ts'
  const originalPort = readFileSync(join(cwd, portFile), 'utf8')
  save(
    portFile,
    'export interface CreditRepository<Id, Model> { remove(id: Id): Promise<Model> }\n',
  )
  const incompatiblePort = sync()
  assert.notEqual(incompatiblePort.status, 0)
  assert.match(incompatiblePort.stderr, /Adapter 必須實作已選輸出埠/)
  assert.equal(
    readFileSync(join(cwd, root, 'adapters/out/credit-storage.server.ts'), 'utf8'),
    storage,
  )
  save(portFile, originalPort)
  ok(run('scripts/verify/architecture.ts'))
  save(
    'src/routes/__root.tsx',
    "import { createRootRoute } from '@tanstack/react-router'\nexport const Route = createRootRoute({})",
  )
  save(
    'src/router.tsx',
    `import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'
export const getRouter = () => createRouter({routeTree})
declare module '@tanstack/react-router' { interface Register { router: ReturnType<typeof getRouter> } }`,
  )
  save(
    'vite.config.ts',
    `import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
export default defineConfig({plugins:[tanstackStart(), react()]})`,
  )
  save(
    'tsconfig.json',
    JSON.stringify({
      compilerOptions: {
        target: 'esnext',
        module: 'esnext',
        moduleResolution: 'bundler',
        jsx: 'react-jsx',
        types: ['node'],
        skipLibCheck: true,
        strict: true,
        allowImportingTsExtensions: true,
        noEmit: true,
      },
      include: ['src'],
    }),
  )
  ok(run('node_modules/vite/bin/vite.js', 'build'))
  ok(run('node_modules/typescript/bin/tsc', '--project', 'tsconfig.json'))
  ok(run(join(cwd, 'write.mjs')))
  ok(run(join(cwd, 'read.mjs')))

  const model = root + 'domain/value-objects/credit-amount.ts'
  const edited = readFileSync(join(cwd, model), 'utf8') + '\n// reviewed amount semantics\n'
  save(model, edited)
  const expanded = [...command.components, { kind: 'clock', name: 'credit-clock' }]
  save(contract, JSON.stringify({ ...command, components: expanded }))
  ok(sync())
  ok(sync())
  assert.equal(readFileSync(join(cwd, model), 'utf8'), edited)
  const clock = root + 'application/ports/out/credit-clock.ts'
  assert.ok(existsSync(join(cwd, clock)))
  save(contract, JSON.stringify(command))
  ok(sync())
  assert.ok(existsSync(join(cwd, clock)))
  save(clock, '// maintained independently\n')
  save(contract, JSON.stringify({ ...command, components: expanded }))
  assert.match(sync().stderr, /既有檔案衝突/)
  assert.equal(readFileSync(join(cwd, clock), 'utf8'), '// maintained independently\n')
  save(contract, JSON.stringify(command))
  save('input.json', JSON.stringify({ ...command, operation: 'another-limit' }))
  assert.match(run('scripts/generate/feature.ts', 'input.json').stderr, /構件路徑衝突/)
  assert.ok(!existsSync(join(cwd, 'docs/features/credits.another-limit.json')))
  save(
    'input.json',
    JSON.stringify({
      ...command,
      operation: 'reuse-limit',
      components: [{ kind: 'value-object', name: 'credit-amount', reuse: true }],
    }),
  )
  ok(run('scripts/generate/feature.ts', 'input.json'))
  assert.equal(readFileSync(join(cwd, model), 'utf8'), edited)
  save(model, 'export const defineCreditAmount = 123\n')
  const invalidComponent = run('scripts/generate/sync-feature.ts', 'credits.reuse-limit')
  assert.notEqual(invalidComponent.status, 0)
  assert.match(invalidComponent.stderr, /重用構件的型別與目錄契約不符/)
  assert.match(invalidComponent.stderr, /credit-amount/)
  save(model, 'export type Wrong = number\n')
  assert.match(
    run('scripts/generate/sync-feature.ts', 'credits.reuse-limit').stderr,
    /公開匯出 defineCreditAmount/,
  )
  save(
    'input.json',
    JSON.stringify({ ...command, components: [{ kind: 'constructor', name: 'bad' }] }),
  )
  assert.match(run('scripts/generate/feature.ts', 'input.json').stderr, /未登記的構件/)
})
