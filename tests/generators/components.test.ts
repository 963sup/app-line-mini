import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test, { type TestContext } from 'node:test'
import { components } from '../../scripts/generate/components/catalog.ts'
import { planComponent } from '../../scripts/generate/components/plan.ts'

// Product acceptance inventory: independently assert the CLI covers every requested role.
const required = [
  'ui',
  'http',
  'rest',
  'graphql',
  'line',
  'cli',
  'controller',
  'presenter',
  'event-consumer',
  'transport-dto',
  'transport-mapper',
  'application-port',
  'use-case-interface',
  'command-port',
  'query-port',
  'application-service',
  'use-case',
  'command',
  'query',
  'handler',
  'dto',
  'application-mapper',
  'authorization',
  'validation',
  'unit-of-work',
  'transaction-boundary',
  'process-manager',
  'saga',
  'idempotency',
  'read-model',
  'projection',
  'event-handler',
  'aggregate',
  'aggregate-root',
  'entity',
  'value-object',
  'invariant',
  'factory',
  'domain-service',
  'domain-event',
  'domain-policy',
  'specification',
  'repository-interface',
  'repository',
  'gateway',
  'publisher',
  'clock',
  'persistence',
  'integration',
  'data-mapper',
  'api-client',
  'event-publisher',
  'queue',
  'outbox',
  'object-storage',
  'logging',
  'metrics',
  'tracing',
  'composition-root',
  'dependency-injection',
  'bootstrap',
]
const cli = resolve('scripts/generate/component.ts')

function run(cwd: string, script: string, ...args: string[]) {
  return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' })
}

function success(result: ReturnType<typeof run>) {
  assert.equal(result.status, 0, result.stdout + result.stderr)
  return result.stdout
}

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'component-acceptance-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'dir')
  writeFileSync(join(root, 'package.json'), '{"type":"module"}')
  success(run(root, resolve('scripts/generate/context.ts'), 'planning'))
  mkdirSync(join(root, 'src/integrations/provider'), { recursive: true })
  return root
}

test('每個 DDD 構件能在獨立目錄與組合專案生成，並通過嚴格編譯與架構檢查', (t) => {
  const root = fixture(t)
  const listing = success(run(root, cli, '--list'))
  assert.equal(
    success(run(root, cli, '--matrix')),
    readFileSync('docs/architecture/component-matrix.md', 'utf8'),
  )
  assert.deepEqual(Object.keys(components).sort(), [...required].sort())
  const batch = { context: [] as string[], integration: [] as string[] }
  const outputs: string[] = []
  for (const [kind, definition] of Object.entries(components)) {
    assert.ok(listing.includes(kind), kind)
    const owner = definition.owner ?? 'context'
    const ownerName = owner === 'context' ? 'planning' : 'provider'
    const name = 'sample-' + kind
    const args = [owner, ownerName, kind, name]
    const isolated = join(root, 'single', kind)
    // Every invocation starts with a fresh owner. A missing dependency cannot
    // accidentally be supplied by a component generated in the previous case.
    cpSync(join(root, 'src'), join(isolated, 'src'), { recursive: true })
    success(run(isolated, cli, ...args))
    const { path } = planComponent(owner, ownerName, kind, name)
    const source = readFileSync(join(isolated, path), 'utf8')
    assert.match(source, /\bexport\b/, path)
    assert.doesNotMatch(source, /\{\{(?:Name|name)\}\}/, path)
    outputs.push(path)
    batch[owner].push(kind, name)
  }

  success(run(root, cli, 'context', 'planning', ...batch.context))
  success(run(root, cli, 'integration', 'provider', ...batch.integration))
  for (const [index, kind] of Object.keys(components).entries()) {
    const path = outputs[index]
    assert.deepEqual(
      readFileSync(join(root, path)),
      readFileSync(join(root, 'single', kind, path)),
      path,
    )
  }
  // Business names may also be a TypeScript global, imported symbol or generic parameter.
  success(
    run(
      root,
      cli,
      'context',
      'planning',
      'gateway',
      'promise',
      'entity',
      'id',
      'dto',
      'readonly',
      'ui',
      'react-node',
    ),
  )
  success(run(root, resolve('scripts/verify/architecture.ts')))
  // Compile a consumer against the actual published signatures, then execute the JS
  // against an isolated Firestore project. A second client checks the persisted result.
  const from = (kind: string) =>
    './' + planComponent('context', 'planning', kind, 'sample-' + kind).path
  writeFileSync(
    join(root, 'exercise.ts'),
    `
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { Firestore } from 'firebase-admin/firestore'
import { createSampleHttp } from '${from('http')}'
import { createSampleCompositionRoot } from '${from('composition-root')}'
import { createSampleUseCase } from '${from('use-case')}'
import type { SampleRepository } from '${from('repository')}'
import { createSamplePersistence } from '${from('persistence')}'
import { defineSampleValueObject } from '${from('value-object')}'

assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080')
const projectId = 'demo-test-' + randomUUID().replaceAll('-', '').slice(0,18)
const positive = defineSampleValueObject((input: string) => {
  const value = Number(input)
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error('invalid quantity')
  return value
}, Object.is)
interface Record { id: string; quantity: number }
const db = new Firestore({ projectId })
const repository: SampleRepository<string, Record> = createSamplePersistence<string, Record, Record>(
  async id => {
    const row = (await db.collection('records').doc(id).get()).data()
    return row ? { id: String(row.id), quantity: Number(row.quantity) } : undefined
  },
  async row => { await db.collection('records').doc(row.id).set(row) },
  row => row, record => record,
)
type Input = { id: string; quantity: string }
function assemble(store: SampleRepository<string, Record>) {
  return createSampleUseCase(
    async (actor: string, input: Input) => { if (actor !== input.id) throw new Error('denied') },
    async (_actor, input) => {
      const record = { id: input.id, quantity: positive.create(input.quantity).value }
      await store.save(record)
      return record
    },
  )
}
// In this fixture the caller supplies an actor already resolved by the session boundary.
function entry(actor: string) {
  return createSampleCompositionRoot(repository, assemble, useCase => createSampleHttp(
    async request => ({ id: 'owner', quantity: await request.text() }),
    input => useCase(actor, input),
    record => Response.json(record),
  ))
}
function request(body: string) {
  return { request: new Request('https://app.test/record', { method: 'POST', body }) }
}
const result = await entry('owner')(request('4'))
assert.deepEqual(await result.json(), { id: 'owner', quantity: 4 })
await assert.rejects(entry('reader')(request('9')), /denied/)
await assert.rejects(entry('owner')(request('0')), /invalid quantity/)
assert.deepEqual(await repository.find('owner'), { id: 'owner', quantity: 4 })
await db.terminate()
const reopened = new Firestore({ projectId })
assert.equal((await reopened.doc('records/owner').get()).get('quantity'), 4)
await reopened.terminate()
`,
  )
  writeFileSync(
    join(root, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        jsx: 'react-jsx',
        strict: true,
        skipLibCheck: true,
        noEmitOnError: true,
        rewriteRelativeImportExtensions: true,
        rootDir: '.',
        outDir: 'dist',
        types: ['node', 'react'],
      },
      include: ['src/**/*', 'single/*/src/**/*', 'exercise.ts'],
    }),
  )
  success(run(root, resolve('node_modules/typescript/bin/tsc'), '-p', '.'))
  success(run(root, join(root, 'dist/exercise.js')))
  for (const path of outputs) {
    assert.ok(
      existsSync(join(root, 'dist', path.replace(/\.tsx?$/, '.js'))),
      '缺少編譯結果 ' + path,
    )
  }
})

test('增量生成保留既有程式，重跑、衝突與非法名稱均有可預期的結果', (t) => {
  const root = fixture(t)
  const args = ['context', 'planning', 'value-object', 'budget']
  success(run(root, cli, ...args))
  const output = join(root, planComponent('context', 'planning', 'value-object', 'budget').path)
  const before = statSync(output, { bigint: true })
  success(run(root, cli, ...args))
  assert.equal(statSync(output, { bigint: true }).mtimeNs, before.mtimeNs)
  const edited = readFileSync(output, 'utf8') + '\n// 手寫規則\n'
  writeFileSync(output, edited)
  const fresh = planComponent('context', 'planning', 'clock', 'work-clock').path
  const rejected = run(
    root,
    cli,
    'context',
    'planning',
    'clock',
    'work-clock',
    'value-object',
    'budget',
  )
  assert.notEqual(rejected.status, 0)
  assert.match(rejected.stderr, /budget/)
  assert.equal(readFileSync(output, 'utf8'), edited)
  assert.equal(existsSync(join(root, fresh)), false)
  success(run(root, cli, 'context', 'planning', 'clock', 'work-clock'))
  assert.equal(readFileSync(output, 'utf8'), edited)

  const paths = () => readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }).sort()
  const initial = paths()
  for (const invalid of [
    ['context', 'planning', 'entity', '../escapes'],
    ['context', '../planning', 'entity', 'item'],
    ['context', 'planning', 'no-such-component', 'item'],
    ['context', 'planning', 'constructor', 'item'],
    ['context', 'planning', 'toString', 'item'],
    ['context', 'planning', 'aggregate', 'invoices', 'aggregate-root', 'invoices'],
    ['context', 'planning', 'entity'],
    ['context', 'missing', 'entity', 'item'],
    ['integration', 'provider', 'value-object', 'item'],
    ['context', 'planning', 'api-client', 'item'],
    ['context', 'planning', 'clock', 'valid', 'entity', 'BadName'],
  ]) {
    assert.notEqual(run(root, cli, ...invalid).status, 0, invalid.join(' '))
    assert.deepEqual(paths(), initial)
  }
})
