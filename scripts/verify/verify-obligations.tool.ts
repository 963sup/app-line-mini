import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { syntax } from '../operation/operation-contracts.tool.ts'

type Profile = {
  id: string
  reviewOwner: string
  purpose: string
  risk: string
  challenge: string
  intents: Array<string>
}
type Scenario = {
  file: string
  title: string
  digest: string
  observations: Record<string, string>
}
type Operation = {
  intent: string
  kind: string
  status: string
  verificationSource: string
  laws: Array<string>
  invariants: Array<string>
}
const requirements = {
  Command: [
    'contract',
    'authority',
    'transition',
    'rejection without effects',
    'retry and commit if persistent',
  ],
  Query: ['contract', 'visibility', 'projection isolation', 'absence of unintended writes'],
  Protocol: ['contract', 'origin and subject', 'invalid input', 'failure and replay'],
}
function keys(value: object, expected: Array<string>) {
  assert.deepEqual(Object.keys(value).sort(), expected.sort(), 'Unexpected obligation fields')
}
function present(s: string) {
  assert(typeof s === 'string' && s.trim().length > 0, 'Empty obligation field')
}

// Pin the reviewed scenario, not a line number or a test file import.
// A matching digest only identifies the reviewed text. Execution is a separate gate.
function scenarios(file: string) {
  assert.match(file, /^tests\/(e2e|properties)\/[\w.-]+\.(spec|test)\.ts$/)
  const text = readFileSync(file, 'utf8')
  const starts = syntax(file)
    .filter(
      (n) =>
        n.type === 'CallExpression' &&
        (n.callee?.name === 'it' || n.callee?.name === 'test') &&
        typeof n.arguments?.[0]?.value === 'string',
    )
    .sort((a, b) => a.start - b.start)
  const index = new Map<string, string>()
  for (const [j, n] of starts.entries()) {
    const title = String(n.arguments?.[0]?.value)
    assert(!index.has(title), title)
    const body = text.slice(n.start, starts[j + 1]?.start).trim()
    index.set(title, createHash('sha256').update(body).digest('hex'))
  }
  return index
}
export function obligations(
  data: { profiles: Array<Profile>; cases: Array<Scenario> },
  operations: Array<Operation>,
  modules: Set<string>,
  load = scenarios,
) {
  keys(data, ['profiles', 'cases'])
  const ids = new Set<string>()
  const profiles = new Map<string, Omit<Profile, 'intents'>>()
  for (const item of data.profiles) {
    keys(item, ['id', 'reviewOwner', 'purpose', 'risk', 'challenge', 'intents'])
    const { intents, ...profile } = item
    assert.match(profile.id, /^[a-z][a-z0-9-]+$/)
    assert(!ids.has(profile.id) && Array.isArray(intents) && intents.length, profile.id)
    ids.add(profile.id)
    assert(
      modules.has(profile.reviewOwner) ||
        ['infra/render', 'infra/retry'].includes(profile.reviewOwner),
      profile.reviewOwner,
    )
    assert(['P0', 'P1', 'P2', 'P3'].includes(profile.risk), profile.id)
    present(profile.purpose)
    present(profile.challenge)
    for (const intent of intents) {
      assert(!profiles.has(intent), intent)
      profiles.set(intent, profile)
    }
  }
  const observed = new Map<string, Array<{ file: string; title: string; outcome: string }>>()
  const files = new Map<string, Map<string, string>>()
  const seen = new Set<string>()
  for (const item of data.cases) {
    keys(item, ['file', 'title', 'digest', 'observations'])
    const { file, title, digest, observations } = item
    const ref = file + '#' + title
    assert(!seen.has(ref) && Object.keys(observations).length, ref)
    seen.add(ref)
    if (!files.has(file)) files.set(file, load(file))
    assert.match(digest, /^[a-f0-9]{64}$/)
    assert.equal(files.get(file)?.get(title), digest, 'Review changed scenario ' + ref)
    for (const [intent, outcome] of Object.entries(observations)) {
      present(outcome)
      assert(profiles.has(intent), intent)
      const list = observed.get(intent) ?? []
      list.push({ file, title, outcome })
      observed.set(intent, list)
    }
  }
  const result = operations.map(
    ({ intent, kind, status, laws, invariants, verificationSource }) => {
      const profile = profiles.get(intent)
      assert(profile && Object.hasOwn(requirements, kind), intent)
      profiles.delete(intent)
      const checks = observed.get(intent) ?? []
      const mapped = laws.length > 0
      assert.equal(mapped, invariants.length > 0, intent)
      const link = checks.some((c) => verificationSource.endsWith('(../../' + c.file + ')'))
      if (status === 'Current') {
        assert(mapped && (link || verificationSource.includes('/tests/oracles/')), intent)
      }
      const gap =
        status === 'Current'
          ? 'remaining branches'
          : !mapped
            ? checks.length
              ? 'scenario without law'
              : 'unmapped'
            : checks.length
              ? 'limited scenario'
              : 'law without current entry'
      return {
        ...profile,
        obligationId: 'operation:' + intent,
        intent,
        required: requirements[kind as keyof typeof requirements],
        checks,
        gap,
      }
    },
  )
  assert.equal(profiles.size, 0, 'Unknown operation')
  return result
}
