import { expect, test } from 'vitest'
import { obligations } from '../../scripts/verify/verify-obligations.tool.ts'

const digest = 'a'.repeat(64)
const fixture = () => ({
  profiles: [
    {
      id: 'access-review',
      purpose: 'Inspect access',
      reviewOwner: 'iam/identity',
      risk: 'P0',
      challenge: 'Cross subject',
      intents: ['inspect'],
    },
  ],
  cases: [
    {
      file: 'tests/e2e/access.spec.ts',
      title: 'access',
      digest,
      observations: { inspect: 'Other subject denied' },
    },
  ],
})
const input = {
  intent: 'inspect',
  kind: 'Query',
  status: 'Pending',
  verificationSource: 'Pending',
  laws: Array<string>(),
  invariants: Array<string>(),
}
const run = (data: ReturnType<typeof fixture>, operation = input) =>
  obligations(data, [operation], new Set(['iam/identity']), () => new Map([['access', digest]]))
test('an entry observation alone leaves the visibility obligation open', () => {
  const [duty] = run(fixture())
  expect(duty.gap).toBe('scenario without law')
  expect(duty.required).toContain('visibility')
  expect(() => run(fixture(), { ...input, status: 'Current' })).toThrow()
  expect(() => run(fixture(), { ...input, laws: ['L'] })).toThrow()
})
test('matching evidence still leaves untested branches open', () => {
  const op = {
    ...input,
    laws: ['L'],
    invariants: ['visibility'],
    status: 'Current',
    verificationSource: 'Current · [access](../../tests/e2e/access.spec.ts)',
  }
  expect(run(fixture(), op)[0].gap).toBe('remaining branches')
  expect(() =>
    run(fixture(), {
      ...op,
      verificationSource: 'Current · [other](../../tests/e2e/other.spec.ts)',
    }),
  ).toThrow()
})
type Fixture = ReturnType<typeof fixture>
const invalid: Record<string, (data: Fixture) => void> = {
  duplicate: (d) => d.profiles.push(d.profiles[0]),
  ambiguous: (d) => d.profiles[0].intents.push('inspect'),
  missing: (d) => d.profiles.pop(),
  unknown: (d) => d.profiles[0].intents.push('gone'),
  owner: (d) => {
    d.profiles[0].reviewOwner = 'unknown'
  },
  outcome: (d) => {
    d.cases[0].observations.inspect = ''
  },
  stale: (d) => {
    d.cases[0].digest = 'b'.repeat(64)
  },
  absent: (d) => {
    d.cases[0].title = 'deleted'
  },
  orphan: (d) => Object.assign(d.cases[0].observations, { deleted: 'refused' }),
  fake: (d) => Object.assign(d.profiles[0], { coverage: 'complete' }),
}
for (const [name, change] of Object.entries(invalid))
  test('rejects ' + name, () => {
    const data = fixture()
    change(data)
    expect(() => run(data)).toThrow()
  })
