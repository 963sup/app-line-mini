import { expect, test } from 'vitest'
import { compareTrace, traceDecisions } from '../../scripts/verify/verify-decisions.tool.ts'

type Inputs = Parameters<typeof traceDecisions>
function setup(): Inputs {
  const authority = 'iam/identity'
  const names = ['read', 'list']
  const data: Inputs[0] = {
    facts: [
      ['subject', authority, 'authenticated user'],
      ['roster', 'organization/account', 'current account'],
    ],
    decisions: [
      ['admit', 'May this subject read?', 'policy', ['subject', 'roster'], ['eligible', 'current']],
      ['project', 'Which fields are public?', 'read', ['roster'], ['current'], ['list']],
    ],
  }
  const catalog = ['eligible', 'current'].map((id) => ({
    id,
    authority,
    kind: 'domain',
    operations: names,
    checks: [],
    lawIds: [id],
    sources: ['model.ts#decide'],
  }))
  const duties = names.map((intent) => ({
    intent,
    id: 'access',
    purpose: 'read',
    risk: 'P0',
    reviewOwner: authority,
    challenge: 'other account',
    checks: [],
    gap: 'remaining branches',
    required: ['contract'],
    obligationId: 'operation:' + intent,
  }))
  return [data, catalog, duties, new Set([authority, 'organization/account']), new Map()]
}
test('separates fact authority from decisions and narrows a shared rule to the reviewed entry', () => {
  const trace = traceDecisions(...setup())
  expect(trace.alignment.map((row) => row.decisions)).toEqual([['admit'], ['admit', 'project']])
  expect(trace.facts[1].authority).not.toBe(trace.decisions[0].authority)
  expect(trace.decisions[0].sources).toEqual(['model.ts#decide'])
})
test('an internal rule needs verification even without a public operation', () => {
  const args = setup()
  args[1][0].operations = []
  args[0].decisions[0][4] = ['eligible']
  args[0].decisions[1].pop()
  const trace = traceDecisions(...args)
  expect(trace.decisions[0].intents).toEqual([])
  expect(trace.decisions[0].requirementId).toBe('decision:admit')
})
test('unlinked operations preserve uncertainty and carry no inferred authority', () => {
  const args = setup()
  args[2].push({ ...args[2][0], intent: 'new', obligationId: 'operation:new' })
  expect(traceDecisions(...args).alignment[2]).toMatchObject({
    decisions: [],
    candidate: 'other account',
  })
})
test('relocating a declaration without losing the original proof can extend a baseline', () => {
  const before = traceDecisions(...setup())
  const args = setup()
  args[1][0].sources.push('new.ts#decide')
  compareTrace(before, traceDecisions(...args))
})
const cases: Record<string, (input: Inputs) => void> = {
  duplicateScope: ([d]) => {
    const [, q, m, f, i] = d.decisions[0]
    d.decisions.push(['copy', q, m, f, i])
  },
  emptyScope: ([d]) => {
    d.decisions[1][5] = []
  },
  duplicate: ([d]) => d.decisions.push(d.decisions[0]),
  conflicting: ([, rules]) => {
    rules[0].authority = 'organization/account'
  },
  missing: ([, rules]) => {
    rules[0].authority = ''
  },
  fact: ([d]) => {
    d.facts[0][1] = 'missing'
  },
  input: ([d]) => {
    d.decisions[0][3] = ['missing']
  },
  stale: ([d]) => {
    d.decisions[0][4] = ['unknown']
  },
  scope: ([d]) => {
    d.decisions[1][5] = ['external']
  },
  orphan: ([d]) => d.facts.push(['unused', 'iam/identity', 'unused']),
  loss: ([d]) => {
    d.decisions[0][5] = ['list']
  },
  missingReference: ([, rules]) => {
    rules[0].sources = []
  },
  missingLaw: ([, rules]) => {
    rules[0].lawIds = []
  },
  obligation: ([, , duties]) => duties.pop(),
  invented: ([d]) => Object.assign(d, { coverage: 'Satisfied' }),
  claim: ([d]) => d.decisions[1].push('Not Applicable'),
  transaction: ([d]) => {
    d.decisions[0][2] = 'commit'
  },
  unknownRoot: ([d]) => {
    d.facts[0] = ['subject', 'iam/identity', 'identity', 'users', 'gone']
  },
}
for (const [name, change] of Object.entries(cases))
  test('rejects ' + name, () => {
    const args = setup()
    change(args)
    expect(() => traceDecisions(...args)).toThrow()
  })
test('same counts cannot hide a removed obligation, owner or storage link', () => {
  const baseline = traceDecisions(...setup())
  for (const edit of [
    (row: typeof baseline) => {
      row.decisions[0].authority = 'elsewhere'
    },
    (row: typeof baseline) => {
      row.facts[0].authority = 'elsewhere'
    },
    (row: typeof baseline) => {
      row.decisions[0].requirement = 'weaker'
    },
    (row: typeof baseline) => {
      row.decisions[0].inputs[0] = 'other'
    },
    (row: typeof baseline) => {
      row.decisions[0].id = 'renamed'
    },
  ]) {
    const after = structuredClone(baseline)
    edit(after)
    expect(() => compareTrace(baseline, after)).toThrow()
  }
})

test('storage custody and physical execution do not transfer preference authority', () => {
  const args = setup()
  args[3].add('preference/localization')
  args[4].set('users', 'organization')
  args[4].set('issues', 'repository')
  const file =
    'src/contexts/governance/adapters/outbound/persistence/iam/firestore/iam-profile.server.ts'
  const source = file + '#writeFirestoreInterfaceLocale'
  args[0].facts[0] = ['locale', 'preference/localization', 'interface language', 'users', source]
  for (const decision of args[0].decisions) decision[3] = ['roster', 'locale']
  const trace = traceDecisions(...args)
  expect(trace.facts[0]).toMatchObject({
    authority: 'preference/localization',
    custodian: 'organization',
  })
  args[0].facts[0][3] = 'issues'
  expect(() => traceDecisions(...args)).toThrow('Missing collection reference')
  args[0].facts[0][3] = 'users'
  args[0].facts[0][4] = file + '#deleted'
  expect(() => traceDecisions(...args)).toThrow('Stale persistence symbol')
})
