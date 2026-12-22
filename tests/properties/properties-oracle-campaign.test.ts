import { expect, it } from 'vitest'
import {
  portableEvidence,
  sourceBatches,
  verifyBatch,
} from '../../scripts/verify/verify-oracle-run.tool.ts'

it('partitions all source obligations exactly once, independent of insertion order', () => {
  expect(sourceBatches(['c', 'a', 'b'], 2)).toEqual([['a', 'b'], ['c']])
  expect(() => sourceBatches(['a', 'a'], 2)).toThrow()
  expect(() => sourceBatches([], 2)).toThrow()
  expect(() => sourceBatches(['a'], 0)).toThrow()
})

it('rejects incomplete, provisional, nondeterministic and below-baseline batch evidence', () => {
  const baseline = {
    tests: { test: 2 },
    sources: { a: { minKilled: 2, maxGaps: 0, maxUnowned: 0 } },
  }
  const report = {
    provisional: false,
    nondeterministic: [] as Array<unknown>,
    baseline: [{ file: 'test', passed: 2, skipped: 0, failed: 0 }],
    results: [
      { id: 'a:1', source: 'a', outcome: 'killed' },
      { id: 'a:2', source: 'a', outcome: 'killed' },
    ],
  }
  const verify = (r: typeof report, batch = ['a']) => verifyBatch(r, ['test'], batch, baseline)
  expect(() => verify(report)).not.toThrow()
  expect(() => verify(report, ['a', 'b'])).toThrow()
  expect(() => verify(report, ['b'])).toThrow()
  expect(() => verify({ ...report, provisional: true })).toThrow()
  expect(() => verify({ ...report, baseline: [] })).toThrow()
  expect(() => verify({ ...report, nondeterministic: ['a:1'] })).toThrow()
  expect(() => verify({ ...report, results: [report.results[0], report.results[0]] })).toThrow(
    'Duplicate mutant',
  )
  expect(() =>
    verify({
      ...report,
      results: [...report.results, { id: 'a:3', source: 'a', outcome: 'setup-error' }],
    }),
  ).toThrow('a:3')
  expect(() => verify({ ...report, results: report.results.slice(1) })).toThrow()
  expect(() =>
    verify({
      ...report,
      results: [...report.results, { id: 'a:3', source: 'a', outcome: 'unowned' }],
    }),
  ).toThrow()
})

it('retains batch reports in the existing CI artifact paths without claiming incomplete evidence is verified', () => {
  const a = { directory: 'batch-001', sources: ['a'], status: 'passed', error: '' }
  const b = { directory: 'batch-002', sources: ['b'], status: 'pending', error: '' }
  const report = {
    provisional: false,
    nondeterministic: [],
    baseline: [{ file: 'test', passed: 1, skipped: 0, failed: 0 }],
    results: [{ id: 'a:1', source: 'a', outcome: 'killed' }],
  }
  const partial = portableEvidence([a, b], new Map([[a.directory, report]]))
  expect(partial).toMatchObject({
    complete: false,
    verified: false,
    provisional: true,
    results: report.results,
  })
  expect(partial.batches).toHaveLength(2)
  const finished = portableEvidence(
    [a, { ...b, status: 'passed' }],
    new Map([
      [a.directory, report],
      [b.directory, { ...report, results: [{ id: 'b:1', source: 'b', outcome: 'killed' }] }],
    ]),
  )
  expect(finished).toMatchObject({ complete: true, verified: true, provisional: false })
  expect(finished.results.map((r) => r.source)).toEqual(['a', 'b'])
  expect(finished.batches[0].baseline).toEqual(report.baseline)
})
