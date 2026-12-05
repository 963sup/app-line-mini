import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { coreComponents } from '../../scripts/generate/components/core.ts'
import { planComponent } from '../../scripts/generate/components/plan.ts'

// Compile contract-only constructs against independent consumer expectations; execute each runtime starter.
test('全部核心構件符合呼叫端契約，並能組合、拒絕無效寫入及保留聚合狀態', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'core-components-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'dir')
  writeFileSync(join(root, 'package.json'), '{"type":"module"}')
  const imports = Object.keys(coreComponents).map((kind) => {
    const symbol = kind
      .split('-')
      .map((word) => word[0].toUpperCase() + word.slice(1))
      .join('')
    const { path, source } = planComponent('context', 'orders', kind, kind)
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), source)
    return `import * as ${symbol} from './${path}'`
  })
  const consumer = `
import assert from 'node:assert/strict'

type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<Condition extends true> = Condition
type Actor = 'owner' | 'guest'
type Read = (actor: Actor, key: string) => Promise<number>
type Handle = (event: { id: string }) => Promise<void>
type Tx = { save(): Promise<void> }
type Row = { id: string; total: number }

export type ContractChecks = [
  Check<Equals<ApplicationPort.ApplicationPort<Actor, string, number>, Read>>,
  Check<Equals<UseCaseInterface.UseCaseInterface<Actor, string, number>['execute'], Read>>,
  Check<Equals<CommandPort.CommandPort<Actor, string, number>, Read>>,
  Check<Equals<QueryPort.QueryPort<Actor, string, number>, Read>>,
  Check<Equals<Handler.Handler<Actor, string, number>, Read>>,
  Check<Equals<Dto.Dto<Row>, Readonly<Row>>>,
  Check<Equals<ApplicationMapper.ApplicationMapper<Row, number>, (row: Row) => number>>,
  Check<Equals<UnitOfWork.UnitOfWork<Tx>['run'], <R>(work: (session: Tx) => Promise<R>) => Promise<R>>>,
  Check<Equals<ProcessManager.ProcessManager<number, string, boolean>, (state: number, event: string) => {state: number; commands: readonly boolean[]}>>,
  Check<Equals<Saga.Saga<string, number>['execute'], (input: string) => Promise<number>>>,
  Check<Equals<Saga.Saga<string, number>['compensate'], (receipt: number) => Promise<void>>>,
  Check<Equals<Idempotency.Idempotency<string, string, number, Tx>['executeOnce'], (id: string, fingerprint: string, work: (tx: Tx) => Promise<number>) => Promise<number>>>,
  Check<Equals<ReadModel.ReadModel<Row, 'total'>, {readonly total: number}>>,
  Check<Equals<EventHandler.EventHandler<{id: string}>, Handle>>,
  Check<Equals<DomainService.DomainService<number, string>, (value: number) => string>>,
  Check<Equals<DomainPolicy.DomainPolicy<Row, boolean>, (row: Readonly<Row>) => boolean>>,
  Check<Equals<RepositoryInterface.RepositoryInterface<string, Row>['find'], (id: string) => Promise<Row | undefined>>>,
  Check<Equals<RepositoryInterface.RepositoryInterface<string, Row>['save'], (row: Row) => Promise<void>>>,
  Check<Equals<(() => number) extends ApplicationPort.ApplicationPort<Actor, string, number> ? true : false, false>>,
  Check<Equals<({ total: number }) extends Entity.Entity<string> ? true : false, false>>,
  Check<Equals<'secret' extends keyof ReadModel.ReadModel<Row, 'total'> ? true : false, false>>
]

const positive = (n: number) => Invariant.assertInvariant(n, value => value > 0)
const amount = ValueObject.defineValueObject((n: number) => { positive(n); return n }, Object.is)
const parse = (value: unknown) => Validation.parseValidation(value, (input): input is number => typeof input === 'number')
const make = Factory.createFactory(parse, positive)
const validateRow = (row: Row) => positive(row.total)
const initial = { id: 'first', total: 1 }
const order = AggregateRoot.createAggregateRoot('stable', { row: initial }, structuredClone, state => validateRow(state.row))
initial.total = 0
assert.equal(order.state.row.total, 1)
order.state.row.total = -5
assert.equal(order.state.row.total, 1)
assert.throws(() => order.change(state => { state.row.total = -1; return state }), /invariant/)
assert.equal(order.state.row.total, 1)
assert.throws(() => make(null), /invalid input/)
assert.throws(() => amount.create(-1), /invariant/)
const rule = Specification.allSpecification<number>(n => n > 0, Number.isInteger)
assert.equal(rule(1), true)
assert.equal(rule(1.5), false)

const permit = async (actor: Actor, input: number) => {
  Authorization.requireAuthorization(actor, input, undefined, (who, n) => who === 'owner' && rule(n))
}
const change = UseCase.createUseCase(permit, async (_actor, input) => {
  const next = make(input)
  order.change(state => ({
    row: Aggregate.transitionAggregate<Row, number>(state.row, next,
      (row, total) => ({...row, total}), validateRow),
  }))
  return order.state.row
})
const act = ApplicationService.createApplicationService({change},
  (ports, actor: Actor, value: number) => ports.change(actor, value))
await assert.rejects(act('guest', 5), /forbidden/)
assert.equal(order.state.row.total, 1)
const updated = await act('owner', 5)
assert.equal(order.id, 'stable')
assert.ok(Entity.sameEntity(initial, updated, Object.is))
assert.ok(amount.equals(amount.create(5), amount.create(updated.total)))
const event = DomainEvent.recordDomainEvent(updated, structuredClone)
updated.total = -1
event.facts.total = 0
assert.equal(event.facts.total, 5)
assert.equal(event.type, 'domain-event')
assert.equal(Projection.projectProjection(0, [event, event], (sum, e) => sum + e.facts.total), 10)
let sessions = 0
const fail = new Error('rollback')
const inTransaction = TransactionBoundary.createTransactionBoundary(
  async <R>(work: (session: number) => Promise<R>) => work(++sessions))
assert.equal(await inTransaction('a', async (tx, input) => input + tx), 'a1')
await assert.rejects(inTransaction('b', async () => { throw fail }), error => error === fail)
assert.equal(sessions, 2)
assert.throws(() => Command.execute({subject: 'owner'}, {total: 3}), /提案階段/)
assert.throws(() => Query.execute(undefined, {}), /提案階段/)
`
  writeFileSync(join(root, 'consumer.ts'), [...imports, consumer].join('\n'))
  writeFileSync(
    join(root, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2022',
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        strict: true,
        skipLibCheck: true,
        types: ['node'],
        outDir: 'dist',
        rewriteRelativeImportExtensions: true,
        noEmitOnError: true,
      },
      include: ['consumer.ts'],
    }),
  )
  const run = (...args: string[]) => {
    const result = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stdout + result.stderr)
  }
  run(resolve('node_modules/typescript/bin/tsc'), '-p', '.')
  run('dist/consumer.js')
})

test('重用時以原生編譯器核對全部模板，拒絕不相容的純型別或收窄的函式', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'component-reuse-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const catalogUrl = new URL('../../scripts/generate/components/catalog.ts', import.meta.url).href
  const planUrl = new URL('../../scripts/generate/components/plan.ts', import.meta.url).href
  const reuseUrl = new URL('../../scripts/generate/components/reuse.ts', import.meta.url).href
  const fixture = `
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { components } from ${JSON.stringify(catalogUrl)}
import { planComponent } from ${JSON.stringify(planUrl)}
import { checkReusableComponents } from ${JSON.stringify(reuseUrl)}
const files = Object.entries(components).map(([kind, definition]) => {
  const plan = planComponent(definition.owner ?? 'context', 'local', kind, 'named-' + kind)
  mkdirSync(dirname(plan.path), {recursive:true})
  writeFileSync(plan.path, plan.source)
  return plan
})
checkReusableComponents(files)
const repo = planComponent('context', 'local', 'repository-interface', 'named-repository-interface')
writeFileSync(repo.path, 'export interface NamedRepositoryInterface<Id, Aggregate> { find(id: Id): Promise<number>; save(item: Aggregate): Promise<void> }')
assert.throws(() => checkReusableComponents([repo]), error => error === 1)
writeFileSync(repo.path, repo.source.replace('Promise<Aggregate | undefined>', 'Promise<Aggregate>'))
checkReusableComponents([repo])
const amount = planComponent('context', 'local', 'value-object', 'named-value-object')
writeFileSync(amount.path, 'export function defineNamedValueObject(input: number): string { return String(input) }')
assert.throws(() => checkReusableComponents([amount]), error => error === 1)
`
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', fixture], {
    cwd: root,
    encoding: 'utf8',
  })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stderr, /named-repository-interface.*error TS2322/)
  assert.match(result.stderr, /named-value-object.*error TS2322/)
})
