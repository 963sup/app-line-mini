import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { globSync, readFileSync } from 'node:fs'
import { activeRoots, contractKey } from '../operation/context-path.ts'
import { operationRows, readOperationContracts } from '../operation/operation-contracts.ts'
import { inventory } from './oracle-catalog.ts'

const read = (file: string) => readFileSync(file, 'utf8')
const roots = activeRoots()
const ownerOf = (path: string) =>
  roots
    .find((root) => path.startsWith(root + '/'))
    ?.split('/')
    .at(-1)
const graph: {
  modules: Array<{ source: string; dependencies: Array<{ resolved: string }> }>
  summary: { error: number }
} = JSON.parse(
  execFileSync(
    'node_modules/.bin/depcruise',
    ['--config', '.dependency-cruiser.mjs', '--output-type', 'json', 'src'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  ),
)
assert.equal(graph.summary.error, 0)
const mapping: Record<string, Array<string>> = {}
for (const { source, dependencies } of graph.modules) {
  const owner = ownerOf(source)
  if (!owner) continue
  const edges = new Set<string>()
  for (const { resolved } of dependencies) {
    const target = ownerOf(resolved)
    if (target && target !== owner) edges.add(target)
  }
  if (edges.size) mapping[source.slice('src/contexts/'.length)] = [...edges].sort()
}
assert.deepEqual(mapping, JSON.parse(read('src/contexts/context-mapping.json')))
const collections = new Map<string, string>()
for (const root of [...roots, 'src/infrastructure/persistence/messaging']) {
  const entries: Array<string> = JSON.parse(read(root + '/firestore-collections.json'))
  for (const entry of entries) {
    assert(typeof entry === 'string' && entry && !collections.has(entry), 'Ambiguous root ' + entry)
    collections.set(entry, root)
  }
}
const contracts = readOperationContracts()
  .map(({ file, ...contract }) => ({ ...contract, file: contractKey(file) }))
  .sort((a, b) => a.id.localeCompare(b.id))
const { evidence } = inventory()
const killed = new Map<string, Set<string>>()
for (const arg of process.argv.slice(2)) {
  if (arg === '--list' || arg.startsWith('--compare=')) continue
  assert(arg.startsWith('--report='))
  const report = JSON.parse(read(arg.slice(9)))
  assert(report.provisional === false && report.nondeterministic.length === 0)
  assert(report.results.length > 0, 'Empty mutation report')
  for (const mutant of report.results) {
    assert.equal(mutant.outcome, 'killed', 'Unresolved mutant ' + mutant.id)
    // A work-bound failure can carry a diagnostic label instead of a registered Law.
    // Resolve only exact Vitest suite names, never a substring of the failure message.
    const declared: Array<string> = mutant.laws.filter((id: string) => evidence.has(id))
    const suites: Array<string> = mutant.by
      .map((name: string) => name.split(' > ')[0])
      .filter((id: string) => evidence.has(id))
    const matches = declared.length ? declared : suites
    assert(matches.length, 'Unresolved mutation ' + mutant.id)
    for (const law of matches) {
      const ids = killed.get(law) ?? new Set<string>()
      ids.add(mutant.source + '#' + mutant.id)
      killed.set(law, ids)
    }
  }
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
const operations = [...operationRows('docs/development/operations.md')].map(
  ({ intent, kind, disposition: contract, evidence: status, id: operationId }) => {
    if (operationId) assert(currentOwner.has(operationId), intent)
    const ids: Array<string> = []
    if (status.includes('/integration/line-operations.oracle.test.ts')) ids.push('LINE-ACTOR-01')
    if (/^resource\/human\/human\/(endMovement|cancelMovement)$/.test(intent))
      ids.push('ATT-MOVE-01')
    if (/^account\/ownership\/manage-owners\/(createOrganization|createEnterprise)$/.test(intent))
      ids.push('IAM-ROOT-01')
    if (
      /^account\/ownership\/manage-owners\/(grant|remove)$/.test(intent) ||
      intent === 'iam/compatibility/revoke-owner'
    )
      ids.push('IAM-ROSTER-01')
    if (/^iam\/membership\/change-owner-eligibility\/(add-member|remove-member)$/.test(intent))
      ids.push('IAM-ROSTER-01')
    if (intent.startsWith('iam/invitation/manage-invitation/')) {
      const action = intent.split('/').at(-1)
      ids.push('IAM-INV-01')
      if (action === 'send') ids.push('IAM-INV-03')
      if (action === 'accept') ids.push('IAM-RED-01')
      if (action === 'previewLink') ids.push('IAM-RED-06', 'IAM-RED-07')
      if (action === 'redeemLink') ids.push('IAM-RED-03', 'IAM-RED-07')
      if (action === 'redeemLink' || action === 'accept')
        ids.push('IAM-INV-02', 'IAM-RED-02', 'IAM-RED-04', 'IAM-RED-05')
      if (action === 'send' || action === 'createLink' || action === 'revoke')
        ids.push('IAM-MGT-01')
    }
    if (intent.startsWith('project/repository-link/')) ids.push('PRJ-LINK-01')
    if (/^project\/(project\/manage-project\/(close|reopen)|set-visibility)$/.test(intent))
      ids.push('PRJ-REV-01')
    if (
      /^repository\/issue\/manage-issue-relations\/(linkSubIssue|linkDependency|reparent)$/.test(
        intent,
      )
    )
      ids.push('REPO-GRAPH-01')
    if (intent === 'repository/activity/repository-activity/checkIn')
      ids.push('SITE-FENCE-01', 'ATT-LOC-01')
    if (/^finance\/budget\/(adjust|allocate|reclaim)$/.test(intent)) ids.push('RES-BUD-01')
    if (/^finance\/expense-claim\/(read|approve|reject|submit)(Personal)?$/.test(intent))
      ids.push('RES-EXP-01')
    if (/^points\/points\/(grant|deduct|reverse)$/.test(intent)) ids.push('RES-PTS-01')
    if (/^account\/groupBinding\/(bind|set-state|set-capability)$/.test(intent)) ids.push('BIND-01')
    if (intent === 'account/set-follow') ids.push('SOC-01')
    if (intent === 'account/sponsors/bookmark' || intent === 'account/sponsors/removeBookmark')
      ids.push('SPN-01')
    if (intent === 'repository/issue/manage-issue/close') ids.push('REC-01')
    if (intent === 'repository/notice.setState' || intent === 'repository/notice.setBatchState')
      ids.push('NTF-01')
    if (intent === 'resource/human/human/requestLeave') ids.push('WFL-01')
    if (intent.startsWith('account/gists/')) ids.push('GIST-01')
    if (intent === 'account/list-my-accounts') ids.push('IAM-DIR-01')
    if (intent.startsWith('iam/membership/change-team-membership/')) ids.push('IAM-MEM-01')
    for (const id of ids) assert(evidence.has(id), id)
    return {
      intent,
      kind,
      contract,
      status: status.split(' ')[0],
      operationId: operationId ?? null,
      owner: operationId ? currentOwner.get(operationId) : null,
      scope: ids.length ? 'partial' : 'unmapped',
      laws: ids,
    }
  },
)
assert(
  operations.length && new Set(operations.map((row) => row.intent)).size === operations.length,
  'Missing or duplicate intents',
)
const modules = roots.flatMap((root) =>
  globSync(root + '/domain/*/**/*.ts')
    .map((file) => file.slice(root.length + 8).split('/')[0])
    .map((name) => ownerOf(root + '/domain') + '/' + name),
)
const snapshot = {
  contracts,
  operations,
  collections: Object.fromEntries(collections),
  mapping,
  modules: [...new Set(modules)].sort(),
  laws,
}
const compare = process.argv.find((arg) => arg.startsWith('--compare='))
if (compare) {
  const prior: typeof snapshot = JSON.parse(read(compare.slice(10)))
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
    contracts: contracts.length,
    operations: operations.length,
    partial: operations.filter((row) => row.laws.length).length,
    collections: collections.size,
    dependencies: Object.keys(mapping).length,
    modules: snapshot.modules.length,
    laws: evidence.size,
  })
