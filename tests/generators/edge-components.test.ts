import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { edgeComponents } from '../../scripts/generate/components/edges.ts'
import { planComponent } from '../../scripts/generate/components/plan.ts'

test('各入口、輸出埠、技術整合與組裝骨架能編譯、組合並執行', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'scaffold-edges-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'), 'dir')
  writeFileSync(join(cwd, 'package.json'), '{"type":"module"}')
  const imports: string[] = []
  for (const scope of ['context', 'integration'] as const) {
    const root = 'src/' + (scope === 'context' ? 'contexts' : 'integrations') + '/probe'
    mkdirSync(join(cwd, root), { recursive: true })
    const args = [resolve('scripts/generate/component.ts'), scope, 'probe']
    for (const [kind, entry] of Object.entries(edgeComponents)) {
      if (scope !== (entry.owner ?? 'context')) continue
      const { path } = planComponent(scope, 'probe', kind, kind)
      const alias = kind
        .split('-')
        .map((x) => x[0].toUpperCase() + x.slice(1))
        .join('')
      imports.push('import * as ' + alias + 'Part from "./' + path.replace(/\.tsx?$/, '.js') + '"')
      args.push(kind, kind)
    }
    execFileSync(process.execPath, args, { cwd, stdio: 'pipe' })
  }
  writeFileSync(
    join(cwd, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        target: 'ES2022',
        lib: ['ES2022', 'DOM'],
        jsx: 'react-jsx',
        outDir: 'build',
        rootDir: '.',
        strict: true,
        skipLibCheck: true,
        types: ['node'],
      },
      include: ['src', 'verify.ts'],
    }),
  )
  writeFileSync(join(cwd, 'verify.ts'), imports.join('\n') + '\n' + exerciseEdges)
  execFileSync(resolve('node_modules/.bin/tsc'), ['-p', 'tsconfig.json'], { cwd, stdio: 'pipe' })
  execFileSync(process.execPath, ['build/verify.js'], { cwd, stdio: 'pipe' })
})

const exerciseEdges = `
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { Firestore } from 'firebase-admin/firestore'
import { renderToStaticMarkup } from 'react-dom/server'

type RecordModel = { id: string; quantity: number }
type Row = { key: string; count: number }
const mapper: DataMapperPart.DataMapper<RecordModel, Row> = {
  restore: row => ({ id: row.key, quantity: row.count }),
  serialize: model => ({ key: model.id, count: model.quantity }),
}
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080')
const database = new Firestore({ projectId: 'demo-test-' + randomUUID().replaceAll('-', '').slice(0,18) })
const records = database.collection('item')
const repo: RepositoryPart.Repository<string, RecordModel> = PersistencePart.createPersistence(
  async (id: string) => {
    const row = (await records.doc(id).get()).data()
    return row && { key: String(row.key), count: Number(row.count) }
  },
  async (row: Row) => { await records.doc(row.key).create(row) },
  mapper.restore, mapper.serialize,
)
assert.equal(await repo.find('missing'), undefined)
await repo.save({ id: 'A', quantity: 2 })
assert.deepEqual(await repo.find('A'), { id: 'A', quantity: 2 })
await assert.rejects(repo.save({ id: 'A', quantity: 3 }))

type Input = TransportDtoPart.TransportDto<{ sku: string }>
const decode: TransportMapperPart.TransportMapper<Input, string> = wire => wire.sku
const present: PresenterPart.Presenter<RecordModel | undefined, Response> = result =>
  Response.json(result ?? null, { status: result ? 200 : 404 })
const handle = CompositionRootPart.createCompositionRoot(repo,
  store => (id: string) => store.find(id),
  read => HttpPart.createHttp(async request => decode({ sku: new URL(request.url).pathname.slice(1) }), read, present))
const request = new Request('https://example.test/A')
const found = await handle({ request })
assert.equal(found.status, 200)
assert.deepEqual(await found.json(), { id: 'A', quantity: 2 })
const rest = RestPart.createRest(async (params: { id: string }) => params.id, repo.find, present)
assert.equal((await rest({ params: {id: 'private'}, request })).status, 404)
const graphql = GraphqlPart.createGraphql((_parent: null, args: Input, ctx: { allowed: boolean }) => {
  if (!ctx.allowed) throw Error('forbidden')
  return decode(args)
}, repo.find)
assert.equal((await graphql(null, {sku: 'A'}, {allowed:true}))?.quantity, 2)
assert.throws(() => graphql(null, {sku: 'A'}, {allowed:false}), /forbidden/)

const delivered: string[] = []
const line = LinePart.createLine(ctx => ctx.destination + '/' + ctx.eventId, async id => { delivered.push(id) })
await line({destination:'inbox', eventId:'event'})
const consume = EventConsumerPart.createEventConsumer((msg: string) => msg,
  async event => { if (event === 'invalid') throw Error('invalid'); delivered.push(event) },
  async msg => { delivered.push('ack-' + msg) })
await consume('ok')
await assert.rejects(consume('invalid'))
assert.deepEqual(delivered, ['inbox/event', 'ok', 'ack-ok'])

const controller = ControllerPart.createController(decode, repo.find)
assert.equal((await controller({sku:'A'}))?.quantity, 2)
const text: string[] = []
const cli = CliPart.createCli(args => ({sku:args[0]}), controller, row => text.push(String(row?.quantity)))
await cli(['A'])
assert.deepEqual(text, ['2'])
assert.equal(renderToStaticMarkup(UiPart.Ui({model: {quantity:2}, children: model => String(model.quantity)})), '2')

const api = ApiClientPart.createApiClient(async req => {
  assert.equal(new Request(req).url, 'https://example.test/A')
  return Response.json({quantity: 2})
})
const gateway: GatewayPart.Gateway<string, number> = IntegrationPart.createIntegration(
  (id: string) => new Request('https://example.test/' + id),
  (req: Request) => api(req, async response => {
    const payload: unknown = await response.json()
    if (!payload || typeof payload !== 'object' || !('quantity' in payload) || typeof payload.quantity !== 'number')
      throw Error('invalid')
    return payload.quantity
  }),
  n => n,
)
assert.equal(await gateway('A'), 2)
const clock: ClockPart.Clock = () => new Date(1)
assert.equal(clock().getTime(), 1)
const queued: string[] = []
const enqueue = QueuePart.createQueue((eventId: number) => String(eventId), async record => { queued.push(record) })
const publish: PublisherPart.Publisher<{id:number}> = EventPublisherPart.createEventPublisher(event => event.id, enqueue)
await publish({id:7})
assert.deepEqual(queued, ['7'])
const tx = { rows: [] as string[] }
const outbox = OutboxPart.createOutbox((event: {id:string}) => event.id, async (transaction: typeof tx, row) => {
  assert.equal(transaction, tx); transaction.rows.push(row)
})
await outbox(tx, {id:'77'})
assert.deepEqual(tx.rows, ['77'])

const values = new Map<string, { value: string }>()
let bytes: Uint8Array = new Uint8Array()
const storage = ObjectStoragePart.createObjectStorage(async (key:string) => key === 'ok'
    ? new Response(Uint8Array.from(bytes)) : new Response(null, {status:key === 'missing' ? 404 : 503}),
  async (_key:string, body) => { bytes = body; return new Response(null, {status:204}) })
await storage.write('ok', new Uint8Array([42]))
assert.deepEqual(await storage.read('ok'), new Uint8Array([42]))
assert.equal(await storage.read('missing'), undefined)
await assert.rejects(storage.read('offline'), /503/)
const logs: string[] = []
LoggingPart.createLogging(record => logs.push(record.level + ':' + record.message))('info', 'read')
const record = MetricsPart.createMetrics((name, value) => logs.push(name + '=' + value))
record('reads', 1)
assert.throws(() => record('reads', NaN))
const trace = TracingPart.createTracing(name => ({
  end: () => logs.push(name + '/end'), recordError: () => logs.push(name + '/error'),
}))
assert.equal(await trace('read', async () => 2), 2)
const fault = Error('failed')
await assert.rejects(trace('read', async () => { throw fault }), error => error === fault)
assert.deepEqual(logs, ['info:read', 'reads=1', 'read/end', 'read/error', 'read/end'])

const load = DependencyInjectionPart.createDependencyInjection(repo, (r, id:string) => r.find(id))
assert.equal((await load('A'))?.quantity, 2)
const stop = await BootstrapPart.createBootstrap(() => database, async db => () => db.terminate())
await stop()
`
