import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { references } from './verify-oracle-catalog.tool.ts'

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
    const run = spawnSync(
      cli,
      [
        '--package',
        dir,
        '--config',
        config,
        '--source',
        [...sources].sort().join(','),
        '--contexts',
        '1',
        '--out',
        out,
        ...args,
      ],
      { stdio: 'inherit', env: { ...process.env, TMPDIR: dir, TMP: dir, TEMP: dir } },
    )
    if (run.error) throw run.error
    if (run.status !== 0) process.exitCode = run.status ?? 1
    else {
      const report = JSON.parse(readFileSync(out + '/results.json', 'utf8'))
      assert.equal(report.provisional, false, 'Provisional result')
      assert.deepEqual(report.nondeterministic, [])
      const verified = new Set<string>()
      for (const row of report.baseline) {
        assert(
          row.passed >= (baseline.tests[row.file] ?? 1) && row.skipped === 0 && row.failed === 0,
          row.file,
        )
        verified.add(row.file)
      }
      assert.deepEqual(verified, new Set(files), 'Missing Oracle baseline')
      const totals = new Map<string, { killed: number; gaps: number; unowned: number }>()
      for (const mutant of report.results) {
        const counts = totals.get(mutant.source) ?? { killed: 0, gaps: 0, unowned: 0 }
        if (mutant.outcome === 'killed') counts.killed++
        else if (mutant.outcome === 'unowned') counts.unowned++
        else {
          assert(
            ['unreached', 'survived', 'crashed'].includes(mutant.outcome),
            'Unexpected result ' + mutant.outcome,
          )
          counts.gaps++
        }
        totals.set(mutant.source, counts)
      }
      assert.deepEqual(new Set(totals.keys()), sources, 'Missing source mutations')
      for (const [source, { killed, gaps, unowned }] of totals) {
        const limit = baseline.sources[source] ?? { minKilled: 1, maxGaps: 0, maxUnowned: 0 }
        const message =
          source + ' — ' + killed + ' killed, ' + gaps + ' gaps, ' + unowned + ' unowned'
        if (gaps || unowned) console.warn('::warning::' + message)
        assert(
          killed >= limit.minKilled && gaps <= limit.maxGaps && unowned <= limit.maxUnowned,
          message,
        )
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
