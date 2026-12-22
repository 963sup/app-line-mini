import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  closeSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { references } from './verify-oracle-catalog.tool.ts'

type Limit = { minKilled: number; maxGaps: number; maxUnowned: number }
type Baseline = { tests: Record<string, number>; sources: Record<string, Limit> }
type Report = {
  provisional: boolean
  nondeterministic: Array<unknown>
  baseline: Array<{ file: string; passed: number; skipped: number; failed: number }>
  results: Array<{ id: string; source: string; outcome: string }>
}

export function sourceBatches(sources: Iterable<string>, size = 8) {
  assert(Number.isSafeInteger(size) && size > 0, 'Invalid batch size')
  const ordered = [...sources].sort()
  assert(ordered.length && new Set(ordered).size === ordered.length, 'Invalid source inventory')
  const batches: Array<Array<string>> = []
  for (let offset = 0; offset < ordered.length; offset += size)
    batches.push(ordered.slice(offset, offset + size))
  return batches
}

export function verifyBatch(
  report: Report,
  files: Array<string>,
  batch: Array<string>,
  baseline: Baseline,
) {
  assert.equal(report.provisional, false, 'Provisional result')
  assert.deepEqual(report.nondeterministic, [])
  const verified = new Set<string>()
  for (const row of report.baseline) {
    assert(!verified.has(row.file), 'Duplicate Oracle baseline ' + row.file)
    assert(
      row.passed >= (baseline.tests[row.file] ?? 1) && row.skipped === 0 && row.failed === 0,
      row.file,
    )
    verified.add(row.file)
  }
  assert.deepEqual(verified, new Set(files), 'Missing Oracle baseline')
  const totals = new Map<string, { killed: number; gaps: number; unowned: number }>()
  const mutants = new Set<string>()
  const failures: Array<string> = []
  for (const mutant of report.results) {
    assert(mutant.id && !mutants.has(mutant.id), 'Duplicate mutant or missing ID: ' + mutant.id)
    mutants.add(mutant.id)
    const counts = totals.get(mutant.source) ?? { killed: 0, gaps: 0, unowned: 0 }
    if (mutant.outcome === 'killed') counts.killed++
    else if (mutant.outcome === 'unowned') counts.unowned++
    else {
      if (!['unreached', 'survived', 'crashed'].includes(mutant.outcome))
        failures.push(mutant.source + ' ' + mutant.id + ': unexpected result ' + mutant.outcome)
      counts.gaps++
    }
    totals.set(mutant.source, counts)
  }
  assert.deepEqual(new Set(totals.keys()), new Set(batch), 'Missing or foreign source mutations')
  for (const [source, { killed, gaps, unowned }] of totals) {
    const limit = baseline.sources[source] ?? { minKilled: 1, maxGaps: 0, maxUnowned: 0 }
    const message = source + ' — ' + killed + ' killed, ' + gaps + ' gaps, ' + unowned + ' unowned'
    if (gaps || unowned) console.warn('::warning::' + message)
    if (killed < limit.minKilled || gaps > limit.maxGaps || unowned > limit.maxUnowned)
      failures.push(message)
  }
  assert.equal(failures.length, 0, failures.join('\n'))
}

type CampaignBatch = { directory: string; sources: Array<string>; status: string; error: string }

// Existing CI uploads only run.*/summary.md and run.*/results.json. Retain all
// batch evidence there, including failures and unfinished source obligations.
export function portableEvidence(
  manifest: Array<CampaignBatch>,
  reports: ReadonlyMap<string, Report>,
) {
  const batches = manifest.map((entry) => ({
    ...entry,
    baseline: reports.get(entry.directory)?.baseline ?? [],
    provisional: reports.get(entry.directory)?.provisional ?? true,
    nondeterministic: reports.get(entry.directory)?.nondeterministic ?? [],
  }))
  const complete = manifest.every(
    (entry) => ['passed', 'failed'].includes(entry.status) && reports.has(entry.directory),
  )
  const verified =
    complete &&
    batches.every(
      (entry) =>
        entry.status === 'passed' && !entry.provisional && entry.nondeterministic.length === 0,
    )
  return {
    complete,
    verified,
    provisional: !verified || batches.some((entry) => entry.provisional),
    nondeterministic: batches.flatMap((entry) => entry.nondeterministic),
    baseline: batches.find((entry) => entry.baseline.length)?.baseline ?? [],
    results: manifest.flatMap((entry) => reports.get(entry.directory)?.results ?? []),
    batches,
  }
}
function main() {
  const args = process.argv.slice(2)
  const check = args.length === 1 && args[0] === '--check'
  assert(
    check ||
      args.length === 0 ||
      (args.length === 2 && args[0] === '--seed' && /^-?\d+$/.test(args[1])),
    'Use --check or --seed <integer>',
  )
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  assert.equal(process.versions.node, pkg.engines.node, 'Restore pinned Node')
  assert.equal(
    'pnpm@' + execFileSync('pnpm', ['--version'], { encoding: 'utf8' }).trim(),
    pkg.packageManager,
    'Restore pinned pnpm',
  )
  for (const name of ['@tanstack/oracles', 'fast-check', 'vitest', 'vite']) {
    const installed = JSON.parse(readFileSync('node_modules/' + name + '/package.json', 'utf8'))
    assert.equal(
      installed.version,
      pkg.devDependencies[name] ?? pkg.dependencies[name],
      name + ' drift. Run pnpm install --frozen-lockfile',
    )
  }
  for (const name of [
    'oracles-explore',
    'oracles-design',
    'oracles-setup',
    'oracles-review',
    'oracles-evaluate-review',
  ]) {
    const path = 'node_modules/@tanstack/oracles/skills/' + name + '/SKILL.md'
    const pointer = readFileSync('.agents/skills/' + name + '/SKILL.md', 'utf8')
    const official = readFileSync(path, 'utf8')
    assert.equal(pointer.split('---')[1], official.split('---')[1], name + ' metadata drift')
    assert(pointer.includes('`' + path + '`'), name + ' pointer drift')
  }
  const cli = resolve('node_modules/.bin/oracle-gaps')
  const help = execFileSync(cli, ['--help'], { encoding: 'utf8' })
  for (const flag of ['--source', '--config', '--package', '--out', '--contexts', '--seed'])
    assert(help.includes(flag), 'CLI missing ' + flag)
  const { files, sources } = references()
  const baseline = JSON.parse(readFileSync('tests/oracles/baseline.json', 'utf8'))
  for (const file of Object.keys(baseline.tests))
    assert(files.includes(file), 'Missing baseline file ' + file)
  for (const source of Object.keys(baseline.sources))
    assert(sources.has(source), 'Missing source ' + source)
  if (!check) {
    const root = resolve('.data/oracle-reports')
    mkdirSync(root, { recursive: true })
    const out = mkdtempSync(root + '/run.')
    const dir = mkdtempSync(resolve('.data/oracle.'))
    const config = 'vitest.oracles.config.ts'
    try {
      for (const entry of ['package.json', config, 'src', 'tests/oracles']) {
        cpSync(entry, dir + '/' + entry, {
          recursive: true,
          filter: (path) => !path.split('/').at(-1)?.startsWith('.'),
        })
      }
      // Separate V8 processes bound the number of source ASTs and mutant copies
      // resident at once; each batch must still pass the entire Oracle baseline.
      const manifest = sourceBatches(sources).map((batch, index) => ({
        directory: 'batch-' + String(index + 1).padStart(3, '0'),
        sources: batch,
        status: 'pending',
        error: '',
      }))
      const reports = new Map<string, Report>()
      const save = () => {
        const evidence = portableEvidence(manifest, reports)
        writeFileSync(out + '/manifest.json', JSON.stringify(manifest, null, 2))
        writeFileSync(out + '/results.json', JSON.stringify(evidence, null, 2))
        writeFileSync(
          out + '/summary.md',
          [
            '# Oracle campaign',
            '',
            'Verified: ' + evidence.verified + '; complete: ' + evidence.complete,
            '',
            ...manifest.flatMap((entry) => [
              '## ' + entry.directory + ' — ' + entry.status,
              '',
              ...entry.sources.map((source) => '- ' + source),
              '',
              entry.error,
              '',
            ]),
          ].join('\n'),
        )
      }
      save()
      for (const entry of manifest) {
        const batchOut = out + '/' + entry.directory
        mkdirSync(batchOut, { recursive: true })
        entry.status = 'running'
        save()
        console.log('Oracle ' + entry.directory + ': ' + entry.sources.length + ' sources')
        const stdout = openSync(batchOut + '/driver.stdout.log', 'w')
        const stderr = openSync(batchOut + '/driver.stderr.log', 'w')
        try {
          const run = spawnSync(
            cli,
            [
              '--package',
              dir,
              '--config',
              config,
              '--source',
              entry.sources.join(','),
              '--contexts',
              '1',
              '--out',
              batchOut,
              ...args,
            ],
            {
              stdio: ['ignore', stdout, stderr],
              env: { ...process.env, TMPDIR: dir, TMP: dir, TEMP: dir },
            },
          )
          if (run.error) throw run.error
          const reportPath = batchOut + '/results.json'
          if (existsSync(reportPath))
            reports.set(entry.directory, JSON.parse(readFileSync(reportPath, 'utf8')) as Report)
          assert.equal(run.status, 0, 'Oracle exited: ' + (run.signal ?? run.status))
          const report = reports.get(entry.directory)
          assert(report, 'Missing mutation report')
          verifyBatch(report, files, entry.sources, baseline)
          entry.status = 'passed'
        } catch (error) {
          entry.status = 'failed'
          entry.error = String(error)
          console.error('::error::' + entry.directory + ': ' + entry.error)
          process.exitCode = 1
        } finally {
          closeSync(stdout)
          closeSync(stderr)
          save()
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
}
if (import.meta.main) main()
