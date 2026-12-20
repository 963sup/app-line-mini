import assert from 'node:assert/strict'
import { syntax } from '../operation/operation-contracts.tool.ts'
import type { obligations } from './verify-obligations.tool.ts'
import type { traceInvariants } from './verify-invariants.tool.ts'

type Fact = [string, string, string] | [string, string, string, string, string]
const methods = {
  read: 'visibility, revocation and projection isolation',
  policy: 'eligibility at the decision instant and refusal',
  change: 'legal transition and preserved state on rejection',
  commit: 'joint write set, rollback, conflict and replay',
  compute: 'boundary values and conservation',
  protocol: 'input contract, failure and replay where applicable',
  review: 'resolve scope with independent witnesses before crediting coverage',
}
type Decision = [string, string, keyof typeof methods, Array<string>, Array<string>, Array<string>?]
type Registry = { facts: Array<Fact>; decisions: Array<Decision> }
type Catalog = ReturnType<typeof traceInvariants>['catalog']
const unique = (values: Array<string>) => [...new Set(values)].sort()
function identity(id: string, label: string, seen: Set<string>) {
  assert(
    typeof id === 'string' && /^[a-z][a-z-]*$/.test(id) && !seen.has(id),
    'Duplicate or invalid identity ' + id,
  )
  assert(typeof label === 'string' && label.trim(), id)
  seen.add(id)
}
function refs(items: Array<string>, id: string) {
  assert(
    Array.isArray(items) && items.length && unique(items).length === items.length,
    'Missing or repeated references ' + id,
  )
}

// File-local storage evidence establishes a review location, never write permission.
export function traceDecisions(
  data: Registry,
  catalog: Catalog,
  duties: ReturnType<typeof obligations>,
  modules: Set<string>,
  collections: Map<string, string>,
) {
  assert.deepEqual(Object.keys(data).sort(), ['decisions', 'facts'])
  const rules = new Map(catalog.map((row) => [row.id, row]))
  const parsed = new Map<string, ReturnType<typeof syntax>>()
  const factIds = new Set<string>()
  const facts = data.facts.map((row) => {
    assert(Array.isArray(row) && [3, 5].includes(row.length), 'Invalid fact fields')
    const [id, authority, meaning, root, source] = row
    identity(id, meaning, factIds)
    assert(
      modules.has(authority) ||
        catalog.some(
          (c) =>
            c.authority === authority && ['contract', 'technical', 'persistence'].includes(c.kind),
        ),
      'Invalid fact authority ' + id,
    )
    if (row.length === 3) return { id, authority, meaning }
    assert(root && source && collections.has(root), 'Unknown custody ' + id)
    assert.match(
      source,
      /^src\/contexts\/[a-z-]+\/adapters\/outbound\/persistence\/[\w-]+\/firestore\/[\w.-]+\.ts#\w+$/,
    )
    const [file, name] = source.split('#')
    const ast = parsed.get(file) ?? syntax(file)
    parsed.set(file, ast)
    assert(
      ast.some(
        (n) =>
          n.type === 'FunctionDeclaration' && Boolean(Reflect.get(n, 'id')) && n.id.name === name,
      ),
      'Stale persistence symbol ' + id,
    )
    assert(
      ast.some(
        (n) =>
          n.type === 'CallExpression' &&
          n.callee?.property?.name === 'collection' &&
          n.arguments?.[0]?.value === root,
      ),
      'Missing collection reference ' + id,
    )
    return { id, authority, meaning, root, source, custodian: collections.get(root) }
  })
  const anchors = new Map(facts.map((fact) => [fact.id, fact.source]))
  const ids = new Set<string>()
  const scopes = new Set<string>()
  const used = new Set<string>()
  const covered = new Map<string, Set<string>>()
  const byIntent = new Map<string, Array<string>>()
  const decisions = data.decisions.map((row) => {
    assert(Array.isArray(row) && [5, 6].includes(row.length), 'Unexpected decision fields')
    const [id, question, mode, inputs, invariants, subset] = row
    identity(id, question, ids)
    assert(Object.hasOwn(methods, mode), 'Unknown decision method ' + id)
    refs(inputs, id)
    refs(invariants, id)
    for (const fact of inputs) {
      assert(factIds.has(fact), 'Unknown fact ' + fact)
      used.add(fact)
    }
    const storageRefs = unique(inputs.flatMap((input) => anchors.get(input) ?? []))
    if (mode === 'commit') assert(storageRefs.length, 'Missing transaction review location ' + id)
    const linked = invariants.map((key) => {
      const rule = rules.get(key)
      assert(
        rule && rule.sources.length && rule.lawIds.length,
        'Unknown or unsupported invariant ' + key,
      )
      return rule
    })
    const authority = linked[0].authority
    assert(authority && linked.every((r) => r.authority === authority), 'Ambiguous authority ' + id)
    const available = unique(linked.flatMap((rule) => rule.operations))
    if (row.length === 6) {
      assert(subset, id)
      refs(subset, id)
    }
    const intents = subset ?? available
    const scope = JSON.stringify([authority, question.trim(), unique(intents)])
    assert(!scopes.has(scope), 'Repeated question in same scope ' + id)
    scopes.add(scope)
    for (const intent of intents) {
      assert(available.includes(intent), 'Unrelated operation ' + intent)
      const matches = byIntent.get(intent) ?? []
      matches.push(id)
      byIntent.set(intent, matches)
    }
    for (const rule of linked) {
      const seen = covered.get(rule.id) ?? new Set<string>()
      const matching = rule.operations.filter((intent) => intents.includes(intent))
      assert(!rule.operations.length || matching.length, 'Disconnected decision ' + id)
      for (const intent of matching) seen.add(intent)
      covered.set(rule.id, seen)
    }
    return {
      id,
      question,
      mode,
      authority,
      inputs,
      invariants,
      intents,
      storageRefs,
      requirementId: 'decision:' + id,
      requirement: methods[mode],
      sources: unique(linked.flatMap((r) => r.sources)),
      laws: unique(linked.flatMap((r) => r.lawIds)),
      mapping: mode === 'review' ? 'review required' : 'registered scope',
    }
  })
  assert.deepEqual(used, factIds, 'Orphan fact')
  for (const rule of catalog)
    assert.deepEqual(
      covered.get(rule.id),
      new Set(rule.operations),
      'Lost decision mapping ' + rule.id,
    )
  const alignment = duties.map(({ intent, obligationId, reviewOwner, gap, id, challenge }) => {
    const matches = byIntent.get(intent) ?? []
    byIntent.delete(intent)
    assert(
      obligationId === 'operation:' + intent && reviewOwner && challenge,
      'Incomplete duty ' + intent,
    )
    return {
      intent,
      obligationId,
      reviewOwner,
      decisions: matches,
      gap,
      reviewProfile: id,
      candidate: matches.length ? null : challenge,
    }
  })
  assert(!byIntent.size, 'Missing operation obligation')
  return { facts, decisions, alignment }
}

type Trace = ReturnType<typeof traceDecisions>
export function compareTrace(before: Trace, after: Trace) {
  const facts = new Map(after.facts.map((row) => [row.id, row]))
  for (const row of before.facts) assert.deepEqual(facts.get(row.id), row, 'Fact changed ' + row.id)
  const decisions = new Map(after.decisions.map((row) => [row.id, row]))
  for (const prior of before.decisions) {
    const row = decisions.get(prior.id)
    assert(row, 'Missing decision ' + prior.id)
    for (const key of ['authority', 'question', 'mode', 'requirement'] as const)
      assert.equal(row[key], prior[key], prior.id)
    for (const key of [
      'inputs',
      'invariants',
      'intents',
      'sources',
      'laws',
      'storageRefs',
    ] as const)
      for (const item of prior[key]) assert(row[key].includes(item), prior.id + ' lost ' + item)
  }
}
