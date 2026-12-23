import { expect, it } from 'vitest'
import {
  nativeBaseline,
  portableEvidence,
  sourceBatches,
  verifyBatch,
} from '../../scripts/verify/verify-oracle-run.tool.ts'

it('partitions all source obligations exactly once, independent of insertion order', () => {
  expect(sourceBatches(['c', 'a', 'b'], 2)).toEqual([['a', 'b'], ['c']])
  expect(() => sourceBatches(['a', 'a'], 2)).toThrow()
  expect(() => sourceBatches([], 2)).toThrow()
  expect(() => sourceBatches(['a'], 0)).toThrow()
  expect(sourceBatches(['a', 'b', 'c', 'd', 'e'])).toEqual([['a', 'b', 'c', 'd'], ['e']])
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
  const reached = { ...report.baseline[0], file: 'indirect' }
  const expanded = {
    ...report,
    baseline: [...report.baseline, reached],
    results: report.results.map((row) => ({ ...row, oracleFiles: ['/snapshot/indirect'] })),
  }
  const catalog = ['test', 'indirect']
  expect(() => verifyBatch(expanded, ['test'], ['a'], baseline, catalog, '/snapshot')).not.toThrow()
  for (const invalid of [{ skipped: 1 }, { failed: 1 }, { passed: 0 }]) {
    const bad = { ...expanded, baseline: [...report.baseline, { ...reached, ...invalid }] }
    expect(() => verifyBatch(bad, ['test'], ['a'], baseline, catalog, '/snapshot')).toThrow(
      'indirect',
    )
  }
  expect(() =>
    verifyBatch(
      { ...expanded, results: report.results },
      ['test'],
      ['a'],
      baseline,
      catalog,
      '/snapshot',
    ),
  ).toThrow('Unrelated Oracle baseline')
  expect(() =>
    verifyBatch(
      { ...expanded, baseline: report.baseline },
      ['test'],
      ['a'],
      baseline,
      catalog,
      '/snapshot',
    ),
  ).toThrow('Missing Oracle baseline')
  expect(() => verify(expanded)).toThrow('Unknown Oracle baseline')
  expect(() =>
    verifyBatch(
      { ...report, baseline: [reached] },
      ['test'],
      ['a'],
      baseline,
      catalog,
      '/snapshot',
    ),
  ).toThrow('Missing Oracle baseline')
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
      results: [...report.results, { id: 'a:3', source: 'a', outcome: 'uncovered' }],
    }),
  ).toThrow('1 unowned')
  expect(() =>
    verify({
      ...report,
      results: [...report.results, { id: 'a:3', source: 'a', outcome: 'unowned' }],
    }),
  ).toThrow()
})

it('retains batch reports in the existing CI artifact paths without claiming incomplete evidence is verified', () => {
  const full = { directory: 'full-baseline', sources: [], status: 'passed', error: '' }
  const a = { directory: 'batch-001', sources: ['a'], status: 'passed', error: '' }
  const b = { directory: 'batch-002', sources: ['b'], status: 'pending', error: '' }
  const report = {
    provisional: false,
    nondeterministic: [],
    baseline: [{ file: 'test', passed: 1, skipped: 0, failed: 0 }],
    results: [{ id: 'a:1', source: 'a', outcome: 'killed' }],
  }
  const fullReport = { ...report, results: [] }
  const partial = portableEvidence(
    [full, a, b],
    new Map([
      [full.directory, fullReport],
      [a.directory, report],
    ]),
  )
  expect(partial).toMatchObject({
    complete: false,
    verified: false,
    provisional: true,
    results: report.results,
  })
  expect(partial.batches).toHaveLength(3)
  const finished = portableEvidence(
    [full, a, { ...b, status: 'passed' }],
    new Map([
      [full.directory, fullReport],
      [a.directory, report],
      [b.directory, { ...report, results: [{ id: 'b:1', source: 'b', outcome: 'killed' }] }],
    ]),
  )
  expect(finished).toMatchObject({ complete: true, verified: true, provisional: false })
  expect(finished.results.map((r) => r.source)).toEqual(['a', 'b'])
  expect(finished.baseline).toEqual(fullReport.baseline)
  expect(portableEvidence([a], new Map([[a.directory, report]])).verified).toBe(false)
  expect(portableEvidence([full, a], new Map([[a.directory, report]])).verified).toBe(false)
  expect(
    portableEvidence(
      [{ ...full, status: 'failed' }, a],
      new Map([
        [full.directory, fullReport],
        [a.directory, report],
      ]),
    ).verified,
  ).toBe(false)
})

it('normalizes actual native baseline counts, refusing nonpassing tests and foreign files', () => {
  const raw = {
    success: true,
    testResults: [
      {
        name: '/snapshot/test',
        status: 'passed',
        assertionResults: [{ status: 'passed' }, { status: 'passed' }],
      },
    ],
  }
  const baseline = { tests: { test: 2 }, sources: {} }
  expect(() => verifyBatch(nativeBaseline(raw, '/snapshot'), ['test'], [], baseline)).not.toThrow()
  raw.testResults[0].assertionResults[1].status = 'pending'
  expect(() => verifyBatch(nativeBaseline(raw, '/snapshot'), ['test'], [], baseline)).toThrow()
  raw.testResults[0].assertionResults[1].status = 'passed'
  raw.testResults[0].name = '/other/test'
  expect(() => verifyBatch(nativeBaseline(raw, '/snapshot'), ['test'], [], baseline)).toThrow(
    'Missing Oracle baseline',
  )
})

it('accepts a resource split only when every original source is verified in nonoverlapping children', () => {
  const full = { directory: 'full-baseline', sources: [], status: 'passed', error: '' }
  const parent = { directory: 'batch-001', sources: ['a', 'b'], status: 'split', error: 'SIGKILL' }
  const child = {
    directory: 'batch-001-1',
    sources: ['a'],
    status: 'passed',
    error: '',
    parent: parent.directory,
  }
  const other = { ...child, directory: 'batch-001-2', sources: ['b'] }
  const report = {
    provisional: false,
    nondeterministic: [],
    baseline: [{ file: 'test', passed: 1, skipped: 0, failed: 0 }],
    results: [],
  }
  const reports = new Map([
    [full.directory, report],
    [child.directory, report],
    [other.directory, report],
  ])
  expect(portableEvidence([full, parent, child, other], reports).verified).toBe(true)
  expect(portableEvidence([full, parent, child], reports).verified).toBe(false)
  expect(
    portableEvidence([full, parent, child, { ...other, sources: ['a'] }], reports).verified,
  ).toBe(false)
  expect(
    portableEvidence([full, parent, child, { ...other, status: 'failed' }], reports).verified,
  ).toBe(false)
})
