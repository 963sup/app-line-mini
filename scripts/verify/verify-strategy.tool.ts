import { checkContextImports } from './verify-diagram-catalog.tool.ts'
import { createHash } from 'node:crypto'
import { compareTrace, traceDecisions } from './verify-decisions.tool.ts'
import { obligations } from './verify-obligations.tool.ts'
import { sourceFeature, traceInvariants } from './verify-invariants.tool.ts'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { globSync, readFileSync } from 'node:fs'
import {
  activeOwners,
  contractKey,
  layerRoot,
  ownerOf,
} from '../operation/operation-context-path.tool.ts'
import {
  operationRows,
  readOperationContracts,
  syntax,
} from '../operation/operation-contracts.tool.ts'
import { inventory } from './verify-oracle-catalog.tool.ts'

const read = (file: string) => readFileSync(file, 'utf8')

const graph: {
  modules: Array<{
    source: string
    dependencies: Array<{ resolved: string; dependencyTypes: Array<string> }>
  }>
  summary: { error: number; violations: Array<unknown> }
} = JSON.parse(
  execFileSync(
    'node_modules/.bin/depcruise',
    ['--config', '.dependency-cruiser.mjs', '--output-type', 'json', 'src'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  ),
)
// The JSON reporter may exit successfully on rule violations. Keep stdout machine-readable.
if (graph.summary.violations.length)
  console.error(JSON.stringify(graph.summary.violations, null, 2))
assert.equal(graph.summary.error, 0, 'dependency-cruiser reported architecture errors')
const valueImports = new Map<string, boolean>()
const mapping: Record<string, Array<string>> = {}
for (const { source, dependencies } of graph.modules) {
  const owner = ownerOf(source)
  if (!owner) continue
  const edges = new Set<string>()
  for (const { resolved, dependencyTypes } of dependencies) {
    const target = ownerOf(resolved)
    if (!target || target === owner) continue
    edges.add(target)
    const pair = owner + ' -> ' + target
    valueImports.set(
      pair,
      valueImports.get(pair) === true || !dependencyTypes.includes('type-only'),
    )
  }
  if (edges.size) mapping[source.slice('src/contexts/'.length)] = [...edges].sort()
}
assert.deepEqual(mapping, JSON.parse(read('src/contexts/context-mapping.json')))
checkContextImports(read('docs/development/architecture.md'), valueImports)
const collections = new Map<string, string>()
const registry: Record<string, Array<string>> = JSON.parse(read('src/contexts/collections.json'))
assert.deepEqual(Object.keys(registry).sort(), activeOwners, 'Collection registry owner mismatch')
for (const [owner, entries] of Object.entries(registry)) {
  assert(Array.isArray(entries), owner)
  for (const entry of entries) {
    assert(typeof entry === 'string' && entry && !collections.has(entry), 'Ambiguous root ' + entry)
    collections.set(entry, owner)
  }
}
const messaging = 'src/infrastructure/persistence/messaging'
for (const entry of JSON.parse(read(messaging + '/firestore-collections.json'))) {
  assert(typeof entry === 'string' && entry && !collections.has(entry), 'Ambiguous root ' + entry)
  collections.set(entry, messaging)
}
const contracts = readOperationContracts()
  .map(({ file, ...contract }) => ({ ...contract, file: contractKey(file) }))
  .sort((a, b) => a.id.localeCompare(b.id))
const { evidence } = inventory()
const routes: Array<{
  identity: string
  law: string
  owners: Array<string>
  route: string
  failure: string
}> = []
const seenMutants = new Set<string>()
const killed = new Map<string, Set<string>>()
for (const arg of process.argv.slice(2)) {
  if (arg === '--list' || arg.startsWith('--compare=')) continue
  assert(arg.startsWith('--report='))
  const report = JSON.parse(read(arg.slice(9)))
  assert(report.provisional === false && report.nondeterministic.length === 0)
  assert(report.results.length > 0, 'Empty mutation report')
  const sources = new Set(
    [...evidence.values()].flatMap((entry) => entry.owns.map((name) => name.split('#')[0])),
  )
  assert.deepEqual(
    new Set(report.options?.sources),
    sources,
    'Incomplete mutation source selection',
  )
  assert.deepEqual(
    new Set(report.results.map((row: { source: string }) => row.source)),
    sources,
    'Missing mutation results',
  )
  assert.deepEqual(
    new Set(report.baseline.map((row: { file: string }) => row.file)),
    new Set([...evidence.values()].map((law) => law.file)),
    'Incomplete Oracle baseline',
  )
  const floor = JSON.parse(read('tests/oracles/baseline.json'))
  for (const row of report.baseline)
    assert(
      row.passed >= (floor.tests[row.file] ?? 1) && row.skipped === 0 && row.failed === 0,
      'Unverified baseline ' + row.file,
    )
  const totals = new Map<string, number>()
  for (const mutant of report.results) {
    totals.set(mutant.source, (totals.get(mutant.source) ?? 0) + 1)
    assert.equal(mutant.outcome, 'killed', 'Unresolved mutant ' + mutant.id)
    // A work-bound failure can carry a diagnostic label instead of a registered Law.
    // Resolve only exact Vitest suite names, never a substring of the failure message.
    const identity = mutant.source + '#' + mutant.id
    assert(!seenMutants.has(identity), 'Duplicate mutant ' + identity)
    seenMutants.add(identity)
    const declared: Array<string> = mutant.laws.filter((id: string) => evidence.has(id))
    const suites: Array<string> = mutant.by
      .map((name: string) => name.split(' > ')[0])
      .filter((id: string) => evidence.has(id))
    const matches = declared.length ? declared : suites
    assert(matches.length, 'Unresolved mutation ' + mutant.id)
    for (const law of new Set(matches)) {
      const owners = [...evidence]
        .filter(
          ([, v]) =>
            v.owns.includes(mutant.source + '#' + mutant.function) ||
            v.owns.includes(mutant.source),
        )
        .map(([key]) => key)
      const route = owners.includes(law) ? (owners.length > 1 ? 'shared' : 'direct') : 'indirect'
      routes.push({ identity, law, owners, route, failure: mutant.by[0] })
      const ids = killed.get(law) ?? new Set<string>()
      ids.add(identity)
      killed.set(law, ids)
    }
  }
  for (const source of sources)
    assert(
      (totals.get(source) ?? 0) >= (floor.sources[source]?.minKilled ?? 1),
      'Incomplete mutation counts ' + source,
    )
}
const laws = Object.fromEntries(
  [...evidence].map(([id, data]) => {
    const invariant = read(data.file)
      .split('### ' + id + '\n')[1]
      ?.split('\n##')[0]
      .trim()
    assert(invariant, id)
    return [id, { ...data, invariant, mutationIds: killed.has(id) ? [...killed.get(id)!] : null }]
  }),
)
const currentOwner = new Map(contracts.map((entry) => [entry.id, entry.file.split('/')[2]]))
const domainFiles = globSync('src/contexts/*/domain/*.ts').sort()
const modules = domainFiles.map((file) => {
  const feature = sourceFeature(file)
  assert(feature, 'Unregistered domain feature ' + file)
  return feature
})
// Record syntax and proof independently. Only model review can assign a tactical role.
const declarations = domainFiles.flatMap((file, index) =>
  syntax(file)
    .filter((node) =>
      [
        'FunctionDeclaration',
        'TSTypeAliasDeclaration',
        'TSInterfaceDeclaration',
        'TSEnumDeclaration',
        'ClassDeclaration',
      ].includes(node.type),
    )
    .map((node) => {
      const source = file + '#' + node.id.name
      return {
        module: modules[index],
        source,
        syntax: node.type,
        lawIds: [...evidence].filter(([, law]) => law.owns.includes(source)).map(([key]) => key),
      }
    }),
)
const inventoryRows = [...operationRows('docs/development/operations.md')]
const { catalog, mapped } = traceInvariants(
  JSON.parse(read('scripts/verify/invariants.json')),
  laws,
  [...new Set(modules)],
  new Set(inventoryRows.map((row) => row.intent)),
)
const operations = inventoryRows.map(
  ({ intent, kind, disposition: contract, evidence: status, id: operationId }) => {
    if (operationId) assert(currentOwner.has(operationId), intent)
    const ids = [...(mapped.get(intent) ?? [])]
    if (status.startsWith('Current ') && status.includes('/tests/oracles/'))
      assert(
        ids.some((id) => status.endsWith('(../../' + laws[id].file + ')')),
        intent + ' wrong Oracle',
      )
    if (status.includes('/integration/integration-line-operations.oracle.test.ts'))
      assert(ids.includes('LINE-ACTOR-01'), intent)
    assert(
      status.startsWith('Current ') || status === 'Pending' || status.startsWith('Pending '),
      intent,
    )
    assert(!status.startsWith('Current ') || ids.length, intent + ' missing evidence')
    return {
      intent,
      kind,
      contract,
      verificationSource: status,
      status: status.split(' ')[0],
      operationId: operationId ?? null,
      owner: operationId ? currentOwner.get(operationId) : null,
      scope: ids.length ? 'partial' : 'unmapped',
      laws: ids,
      invariants: catalog
        .filter((entry) => entry.operations.includes(intent))
        .map((entry) => entry.id),
      coverage: ids.length ? 'partial' : 'unverified',
    }
  },
)
assert(
  operations.length && new Set(operations.map((row) => row.intent)).size === operations.length,
  'Missing or duplicate intents',
)
assert(operations.filter((row) => !row.laws.length).length <= 253, 'Unmapped operation regression')
assert(operations.filter((row) => row.status === 'Pending').length <= 284, 'Pending regression')
const duties = obligations(
  JSON.parse(read('scripts/verify/obligations.json')),
  operations,
  new Set(modules),
)
const trace = traceDecisions(
  JSON.parse(read('scripts/verify/decisions.json')),
  catalog,
  duties,
  new Set(modules),
  collections,
)
// Governance entries have a reviewed observation in addition to a decision Law.
// Match the obligation's scope. Technical protocols can lack a contract owner.
const governance = new Set(
  activeOwners.filter((owner) => layerRoot(owner) === 'src/contexts/governance'),
)
for (const [i, duty] of duties.entries()) {
  if (!governance.has(duty.reviewOwner.split('/')[0])) continue
  const op = operations[i]
  assert(
    op.intent === duty.intent &&
      op.status === 'Current' &&
      duty.checks.some((check) => op.verificationSource.endsWith('(../../' + check.file + ')')),
    'Missing Governance entry evidence ' + duty.intent,
  )
}
// ADR-0010. IAM supplies eligibility. Repository alone decides public disclosure.
const disclosure = catalog.find((entry) => entry.id === 'visibility.private-disclosure')
assert(
  disclosure?.authority === 'repository/repository' &&
    disclosure.sources.includes(
      'src/contexts/collaboration/domain/repository-access.policy.ts#canReadPublicRepositorySummary',
    ) &&
    disclosure.checks.includes(
      'tests/properties/properties-gov-visibility.test.ts#internal suppresses a public flag and transfer clears the visibility scope',
    ) &&
    (laws['REPO-VIS-05']?.calibrations ?? 0) >= 3,
  'Missing disclosure transfer evidence',
)
const snapshot = {
  trace,
  obligations: duties,
  catalog,
  declarations,
  routes,
  contracts,
  operations,
  collections: Object.fromEntries(collections),
  mapping,
  modules: [...new Set(modules)].sort(),
  laws,
}
const compare = process.argv.find((arg) => arg.startsWith('--compare='))
if (compare) {
  const prior: Pick<typeof snapshot, 'contracts' | 'collections' | 'operations' | 'laws'> &
    Partial<Pick<typeof snapshot, 'catalog' | 'obligations' | 'routes' | 'trace'>> = JSON.parse(
    read(compare.slice(10)),
  )
  assert.deepEqual(
    JSON.parse(JSON.stringify(contracts)),
    prior.contracts,
    'Public contract metadata changed',
  )
  assert.deepEqual(
    operations.map(({ intent, kind, contract, operationId }) => ({
      intent,
      kind,
      contract,
      operationId,
    })),
    prior.operations.map(({ intent, kind, contract, operationId }) => ({
      intent,
      kind,
      contract,
      operationId,
    })),
    'Operation inventory changed',
  )
  // Compare only the exact d5475df trace through this one-way transfer.
  // Keep the original snapshot intact. Retire when the pre-transfer baseline leaves use.
  const transfer =
    createHash('sha256')
      .update(JSON.stringify([prior.catalog, prior.trace]))
      .digest('hex') === '6d6ea6f511d541cae8e07d82c7a0ba08f3f5ac2463a837bdd4e1a3084f43970e'
  for (const before of prior.catalog ?? []) {
    const authority: string =
      transfer && before.id === disclosure.id ? disclosure.authority : before.authority
    const row = catalog.find((entry) => entry.id === before.id)
    assert(
      row && row.authority === authority && row.kind === before.kind,
      'Decision changed ' + before.id,
    )
    for (const field of ['lawIds', 'operations', 'checks'] as const)
      for (const ref of before[field]) assert(row[field].includes(ref), before.id + ' lost ' + ref)
  }
  for (const [name, owner] of Object.entries(prior.collections))
    assert.equal(snapshot.collections[name], owner, 'Collection changed ' + name)
  if (prior.routes?.length) {
    const observed = new Set(routes.map((row) => row.identity))
    for (const row of prior.routes)
      assert(observed.has(row.identity), 'Missing baseline mutant ' + row.identity)
  }
  if (prior.trace) {
    const expected = structuredClone(prior.trace)
    if (transfer) {
      const decision = expected.decisions.find((item) => item.id === 'disclose-internal')
      assert(decision)
      decision.authority = disclosure.authority
    }
    compareTrace(expected, trace)
  }
  const indexed = new Map(duties.map((row) => [row.intent, row]))
  for (const before of prior.obligations ?? []) {
    const after = indexed.get(before.intent)
    assert(after, before.intent)
    for (const field of ['id', 'reviewOwner', 'obligationId', 'risk'] as const)
      assert.equal(after[field], before[field], before.intent)
    for (const step of before.required) assert(after.required.includes(step), before.intent)
    for (const check of before.checks)
      assert(
        after.checks.some(
          (item) =>
            item.file === check.file &&
            item.title === check.title &&
            item.outcome === check.outcome,
        ),
        before.intent,
      )
  }
  const byIntent = new Map(operations.map((row) => [row.intent, row.laws]))
  const current = new Set(
    operations.filter((row) => row.status === 'Current').map((row) => row.intent),
  )
  for (const row of prior.operations) {
    if (row.status === 'Current')
      assert(current.has(row.intent), row.intent + ' lost current evidence')
    for (const id of row.laws)
      assert(byIntent.get(row.intent)?.includes(id), row.intent + ' lost ' + id)
  }
  for (const [id, law] of Object.entries(prior.laws)) {
    for (const owned of law.owns) assert(laws[id]?.owns.includes(owned), id + ' lost ' + owned)
    if (law.calibrationFactory)
      assert.equal(laws[id]?.calibrationFactory, law.calibrationFactory, id)
    assert.equal(laws[id]?.invariant, law.invariant, id)
    if (law.calibrations !== null) assert((laws[id].calibrations ?? 0) >= law.calibrations, id)
  }
}
if (process.argv.includes('--list')) console.log(JSON.stringify(snapshot, null, 2))
else
  console.log({
    invariants: catalog.length,
    contracts: contracts.length,
    operations: operations.length,
    obligations: duties.length,
    pending: operations.filter((row) => row.status === 'Pending').length,
    reviewedScenarios: duties.filter((row) => row.checks.length).length,
    decisions: trace.decisions.length,
    facts: trace.facts.length,
    unresolved: trace.alignment.filter((row) => !row.decisions.length).length,
    partial: operations.filter((row) => row.laws.length).length,
    collections: collections.size,
    dependencies: Object.keys(mapping).length,
    modules: snapshot.modules.length,
    laws: evidence.size,
  })
