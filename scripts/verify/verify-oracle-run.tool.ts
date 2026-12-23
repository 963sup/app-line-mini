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
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { basename, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { references } from './verify-oracle-catalog.tool.ts'

type Limit = { minKilled: number; maxGaps: number; maxUnowned: number }
type Baseline = { tests: Record<string, number>; sources: Record<string, Limit> }
type Report = {
  provisional: boolean
  nondeterministic: Array<unknown>
  baseline: Array<{ file: string; passed: number; skipped: number; failed: number }>
  results: Array<{ id: string; source: string; outcome: string; oracleFiles?: Array<string> }>
}

type NativeBaseline = {
  success: boolean
  testResults: Array<{ name: string; status: string; assertionResults: Array<{ status: string }> }>
}

// This proves passing counts only. Mutant nondeterminism and coverage are checked
// separately in each official oracle-gaps report.
export function nativeBaseline(raw: NativeBaseline, root: string): Report {
  return {
    provisional: raw.success !== true || raw.testResults.some((row) => row.status !== 'passed'),
    nondeterministic: [],
    baseline: raw.testResults.map((row) => ({
      file: relative(root, row.name),
      passed: row.assertionResults.filter((test) => test.status === 'passed').length,
      failed: row.assertionResults.filter((test) => test.status === 'failed').length,
      skipped: row.assertionResults.filter((test) => !['passed', 'failed'].includes(test.status))
        .length,
    })),
    results: [],
  }
}

export function sourceBatches(sources: Iterable<string>, size = 4) {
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
  inventory = files,
  snapshot?: string,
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
  // Require the exact union of declared owners and catalogued mutation witnesses.
  const required = new Set(files)
  if (snapshot) {
    for (const mutant of report.results) {
      for (const path of mutant.oracleFiles ?? []) {
        const file = relative(snapshot, path)
        assert(inventory.includes(file), 'Unknown Oracle baseline: ' + file)
        required.add(file)
      }
    }
  }
  for (const file of required) assert(verified.has(file), 'Missing Oracle baseline: ' + file)
  for (const file of verified) {
    assert(inventory.includes(file), 'Unknown Oracle baseline: ' + file)
    assert(required.has(file), 'Unrelated Oracle baseline: ' + file)
  }
  const totals = new Map<string, { killed: number; gaps: number; unowned: number }>()
  const mutants = new Set<string>()
  const failures: Array<string> = []
  for (const mutant of report.results) {
    assert(mutant.id && !mutants.has(mutant.id), 'Duplicate mutant or missing ID: ' + mutant.id)
    mutants.add(mutant.id)
    const counts = totals.get(mutant.source) ?? { killed: 0, gaps: 0, unowned: 0 }
    if (mutant.outcome === 'killed') counts.killed++
    else if (mutant.outcome === 'unowned' || mutant.outcome === 'uncovered') counts.unowned++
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

type CampaignBatch = {
  directory: string
  sources: Array<string>
  status: string
  error: string
  parent?: string
}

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
  const fullBaseline = manifest.find((entry) => entry.directory === 'full-baseline')
  const leaves = batches.filter((entry) => entry.status !== 'split')
  const roots = manifest
    .filter((entry) => !entry.parent)
    .flatMap((entry) => entry.sources)
    .sort()
  const obligations = leaves.flatMap((entry) => entry.sources).sort()
  const partitioned =
    new Set(manifest.map((entry) => entry.directory)).size === manifest.length &&
    new Set(roots).size === roots.length &&
    JSON.stringify(roots) === JSON.stringify(obligations) &&
    manifest.every((entry) => {
      const children = manifest.filter((child) => child.parent === entry.directory)
      return entry.status === 'split'
        ? children.length > 1 &&
            JSON.stringify(children.flatMap((child) => child.sources).sort()) ===
              JSON.stringify([...entry.sources].sort())
        : children.length === 0
    }) &&
    manifest.every(
      (entry) =>
        !entry.parent ||
        manifest.some((parent) => parent.directory === entry.parent && parent.status === 'split'),
    )
  const complete =
    !!fullBaseline &&
    partitioned &&
    leaves.every(
      (entry) => ['passed', 'failed'].includes(entry.status) && reports.has(entry.directory),
    )
  const verified =
    complete &&
    leaves.every(
      (entry) =>
        entry.status === 'passed' && !entry.provisional && entry.nondeterministic.length === 0,
    )
  return {
    complete,
    verified,
    provisional: !verified || leaves.some((entry) => entry.provisional),
    nondeterministic: leaves.flatMap((entry) => entry.nondeterministic),
    baseline: reports.get('full-baseline')?.baseline ?? [],
    results: leaves.flatMap((entry) => reports.get(entry.directory)?.results ?? []),
    batches,
  }
}
// Workspace importers share the dependency lockfile, not all peer versions.
export function verifyWorkspaceLockfiles(files: Array<string>) {
  const lockfiles = files.filter((file) =>
    /^(pnpm-lock\.yaml|package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|bun\.lockb?)$/.test(
      basename(file),
    ),
  )
  assert.deepEqual(
    lockfiles,
    ['pnpm-lock.yaml'],
    'Expected a single root package dependency lockfile',
  )
}

// The lint parser intentionally uses its own TypeScript version, unlike the application.
export function verifyOracleLintToolchain(
  root = 'tooling/oracle-lint',
  sharedVersions?: Record<string, string>,
) {
  const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
    dependencies: Record<string, string>
  }
  const listed = JSON.parse(
    execFileSync('pnpm', ['--dir', root, 'list', '--lockfile-only', '--json', '--depth=0'], {
      encoding: 'utf8',
    }),
  ) as Array<{ path: string; dependencies?: Record<string, { version: string }> }>
  const restore = 'Run pnpm install --frozen-lockfile from the workspace root'
  assert.equal(listed.length, 1, 'Expected one Oracle lint lockfile importer')
  assert.equal(listed[0]?.path, resolve(root), 'Oracle lint lockfile importer missing')
  const locked = Object.fromEntries(
    Object.entries(listed[0]?.dependencies ?? {}).map(([name, entry]) => [name, entry.version]),
  )
  assert.deepEqual(locked, manifest.dependencies, 'Oracle lint lock drift')
  for (const [name, version] of Object.entries(sharedVersions ?? {}))
    assert.equal(manifest.dependencies[name], version, name + ' differs between Oracle toolchains')
  for (const [name, version] of Object.entries(manifest.dependencies)) {
    const installed = resolve(root, 'node_modules', name, 'package.json')
    assert(existsSync(installed), name + ' missing from Oracle lint toolchain. ' + restore)
    assert.equal(
      JSON.parse(readFileSync(installed, 'utf8')).version,
      version,
      name + ' drift. ' + restore,
    )
  }
  assert(
    existsSync(resolve(root, 'node_modules/eslint/bin/eslint.js')),
    'Oracle lint executable missing. ' + restore,
  )
  if (manifest.dependencies['@typescript-eslint/parser']) {
    const parser = createRequire(
      realpathSync(resolve(root, 'node_modules/@typescript-eslint/parser/package.json')),
    )
    const estree = createRequire(
      parser.resolve('@typescript-eslint/typescript-estree/package.json'),
    )
    for (const consumer of [parser, estree]) {
      const peer = JSON.parse(readFileSync(consumer.resolve('typescript/package.json'), 'utf8'))
      assert.equal(
        peer.version,
        manifest.dependencies.typescript,
        'Oracle lint TypeScript peer drift',
      )
    }
  }
}

function main() {
  const { values } = parseArgs({
    options: {
      check: { type: 'boolean' },
      fast: { type: 'boolean' },
      list: { type: 'boolean' },
      seed: { type: 'string' },
      context: { type: 'string' },
      source: { type: 'string' },
      law: { type: 'string' },
      'diff-base': { type: 'string' },
    },
  })
  const selectors = (['context', 'source', 'law', 'diff-base'] as const).filter(
    (key) => values[key] !== undefined,
  )
  assert(selectors.length <= 1, 'Choose one Oracle selector')
  assert(values.seed === undefined || /^-?\d+$/.test(values.seed), 'Seed must be an integer')
  assert(!values.fast || !values.seed, 'Seed applies to the mutation campaign, not fast feedback')
  assert(!values.check || process.argv.length === 3, '--check must run alone')
  const check = values.check
  const args = values.seed === undefined ? [] : ['--seed', values.seed]
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  if (check) {
    const files = execFileSync(
      'git',
      ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
      {
        encoding: 'utf8',
      },
    )
    verifyWorkspaceLockfiles(files.split('\0').filter((file) => file && existsSync(file)))
    verifyOracleLintToolchain('tooling/oracle-lint', {
      '@tanstack/oracles': pkg.devDependencies['@tanstack/oracles'],
      'fast-check': pkg.devDependencies['fast-check'],
      vitest: pkg.devDependencies.vitest,
      vite: pkg.devDependencies.vite ?? pkg.dependencies.vite,
    })
  }
  assert.equal(process.versions.node, pkg.engines.node, 'Restore pinned Node')
  assert.equal(
    'pnpm@' + execFileSync('pnpm', ['--version'], { encoding: 'utf8' }).trim(),
    pkg.packageManager,
    'Restore pinned pnpm',
  )
  for (const name of ['@tanstack/oracles', 'fast-check', 'vitest', 'vite', 'typescript']) {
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
    const skill = '.agents/skills/' + name + '/SKILL.md'
    assert.equal(realpathSync(skill), realpathSync(path), name + ' skill drift')
  }
  const cli = resolve('node_modules/.bin/oracle-gaps')
  const help = execFileSync(cli, ['--help'], { encoding: 'utf8' })
  for (const flag of ['--source', '--config', '--package', '--out', '--contexts', '--seed'])
    assert(help.includes(flag), 'CLI missing ' + flag)
  const { files, sources, registry, evidence } = references()
  const baseline = JSON.parse(readFileSync('tests/oracles/baseline.json', 'utf8'))
  for (const file of Object.keys(baseline.tests))
    assert(files.includes(file), 'Missing baseline file ' + file)
  for (const source of Object.keys(baseline.sources))
    assert(sources.has(source), 'Missing source ' + source)
  const config = 'vitest.oracles.config.ts'
  const vitest = resolve('node_modules/.bin/vitest')
  const selected = new Set<string>()
  const catalogRows = [...evidence.values()]
  const sourceOf = (owner: string) => owner.split('#')[0]
  const selector = selectors.at(0)
  const input = selector ? (values[selector] ?? '') : ''
  assert(!selector || input.trim().length > 0, 'Oracle selector must not be empty')
  if (selector === 'law') {
    const file = registry.get(input)
    assert(file, 'Unknown Oracle law: ' + input)
    selected.add(file)
  } else if (selector === 'context') {
    // The catalog directories and invariant registry are the existing ownership authorities.
    for (const file of files) {
      if (file.startsWith('tests/oracles/' + input + '/')) selected.add(file)
    }
    for (const row of catalogRows) {
      if (row.owns.some((owner) => sourceOf(owner).startsWith('src/contexts/' + input + '/'))) {
        selected.add(row.file)
      }
    }
    const invariants = JSON.parse(readFileSync('scripts/verify/invariants.json', 'utf8')) as Array<
      [string, string, string, Array<string>]
    >
    for (const [, owner, , laws] of invariants) {
      if (owner === input || owner.startsWith(input + '/')) {
        for (const law of laws) {
          const file = registry.get(law)
          if (file) selected.add(file)
        }
      }
    }
  } else if (selector === 'source') {
    assert(
      sources.has(input),
      'Source has no registered Oracle owner; use --diff-base or the full run',
    )
    for (const row of catalogRows) {
      if (row.owns.some((owner) => sourceOf(owner) === input)) selected.add(row.file)
    }
  } else if (selector === 'diff-base') {
    const base = execFileSync(
      'git',
      ['rev-parse', '--verify', '--end-of-options', input + '^{commit}'],
      {
        encoding: 'utf8',
      },
    ).trim()
    const gitPaths = (pathArgs: Array<string>) =>
      execFileSync('git', pathArgs, { encoding: 'utf8' }).split('\0').filter(Boolean)
    const changed = gitPaths(['diff', '--name-only', '--no-renames', '-z', base, '--'])
    const untracked = gitPaths(['ls-files', '--others', '--exclude-standard', '-z'])
    // Unregistered paths (including dependencies, deleted files and tooling) can
    // affect behavior outside declared owners. Escalate rather than guess.
    if (
      untracked.length ||
      !changed.length ||
      changed.some((path) => !sources.has(path) && !files.includes(path))
    ) {
      console.log('Oracle diff scope is unbounded; selecting full inventory')
      files.forEach((file) => selected.add(file))
    } else {
      for (const row of catalogRows) {
        if (
          changed.includes(row.file) ||
          row.owns.some((owner) => changed.includes(sourceOf(owner)))
        ) {
          selected.add(row.file)
        }
      }
      // Native Vitest dependency selection supplements declared owners, including
      // other Oracle files importing the changed source. It is not a new graph.
      const related = JSON.parse(
        execFileSync(
          vitest,
          ['list', '--config', config, '--changed', base, '--filesOnly', '--json'],
          { encoding: 'utf8' },
        ),
      ) as Array<{ file: string }>
      for (const row of related) {
        const file = relative(process.cwd(), row.file)
        assert(files.includes(file), 'Unexpected Vitest Oracle file: ' + file)
        selected.add(file)
      }
    }
  } else {
    files.forEach((file) => selected.add(file))
  }
  assert(selected.size, 'No Oracle files match selector')
  const selectedSources = new Set(
    catalogRows.filter((row) => selected.has(row.file)).flatMap((row) => row.owns.map(sourceOf)),
  )
  assert(selectedSources.size, 'No Oracle sources match selector')
  const selectedFiles = [...selected].sort()
  if (values.list) {
    console.log(JSON.stringify({ files: selectedFiles, sources: [...selectedSources].sort() }))
  } else if (values.fast) {
    console.log('Fast feedback only; mutation verification is still required')
    const run = spawnSync(vitest, ['run', '--config', config, ...selectedFiles], {
      stdio: 'inherit',
    })
    if (run.error) throw run.error
    process.exitCode = run.status ?? 1
  } else if (!check) {
    console.log(
      'Mutation scope: ' +
        selectedSources.size +
        '/' +
        sources.size +
        ' sources; full Oracle baseline',
    )
    const root = resolve('.data/oracle-reports')
    mkdirSync(root, { recursive: true })
    const out = mkdtempSync(root + '/run.')
    const dir = mkdtempSync(resolve('.data/oracle.'))
    try {
      for (const entry of ['package.json', config, 'src', 'tests/oracles']) {
        cpSync(entry, dir + '/' + entry, {
          recursive: true,
          filter: (path) => !path.split('/').at(-1)?.startsWith('.'),
        })
      }
      // Check the full snapshot once, then each batch’s declared owners and mutation witnesses.
      // Separate processes still bound resident ASTs and mutant copies.
      const manifest: Array<CampaignBatch> = [
        { directory: 'full-baseline', sources: [], status: 'pending', error: '' },
        ...sourceBatches(selectedSources).map((batch, index) => ({
          directory: 'batch-' + String(index + 1).padStart(3, '0'),
          sources: batch,
          status: 'pending',
          error: '',
        })),
      ]
      const reports = new Map<string, Report>()
      const save = () => {
        const campaignEvidence = {
          ...portableEvidence(manifest, reports),
          fullInventory: selectedSources.size === sources.size,
          selection: {
            selector: selector ?? 'full',
            input,
            sourceCount: selectedSources.size,
            totalSources: sources.size,
          },
        }
        writeFileSync(out + '/manifest.json', JSON.stringify(manifest, null, 2))
        writeFileSync(out + '/results.json', JSON.stringify(campaignEvidence, null, 2))
        writeFileSync(
          out + '/summary.md',
          [
            '# Oracle campaign',
            '',
            'Verified: ' +
              campaignEvidence.verified +
              '; complete: ' +
              campaignEvidence.complete +
              '; full inventory: ' +
              campaignEvidence.fullInventory,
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
        const full = entry.directory === 'full-baseline'
        if (!full && manifest[0].status !== 'passed') break
        const batchOut = out + '/' + entry.directory
        mkdirSync(batchOut, { recursive: true })
        entry.status = 'running'
        save()
        console.log('Oracle ' + entry.directory + ': ' + entry.sources.length + ' sources')
        const stdout = openSync(batchOut + '/driver.stdout.log', 'w')
        const stderr = openSync(batchOut + '/driver.stderr.log', 'w')
        let split = false
        try {
          const reportPath = batchOut + '/results.json'
          const environment = { ...process.env, TMPDIR: dir, TMP: dir, TEMP: dir }
          const nativeReport = batchOut + '/vitest.json'
          // The CLI's full --no-mutants path also builds all ASTs and can exhaust
          // the Box's V8 zone. Run the same Oracle config with the native runner.
          const run = full
            ? spawnSync(
                vitest,
                [
                  'run',
                  '--config',
                  dir + '/' + config,
                  '--reporter=json',
                  '--outputFile',
                  nativeReport,
                ],
                {
                  cwd: dir,
                  stdio: ['ignore', stdout, stderr],
                  env: {
                    ...environment,
                    ...(values.seed === undefined ? {} : { ORACLE_SEED: values.seed }),
                  },
                },
              )
            : spawnSync(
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
                { stdio: ['ignore', stdout, stderr], env: environment },
              )
          if (run.error) throw run.error
          if (full && existsSync(nativeReport)) {
            const raw = JSON.parse(readFileSync(nativeReport, 'utf8')) as NativeBaseline
            const normalized = nativeBaseline(raw, dir)
            writeFileSync(reportPath, JSON.stringify(normalized, null, 2))
          }
          if (existsSync(reportPath))
            reports.set(entry.directory, JSON.parse(readFileSync(reportPath, 'utf8')) as Report)
          split =
            !full &&
            entry.sources.length > 1 &&
            run.status === 3 &&
            !existsSync(reportPath) &&
            /SIGKILL|SIGABRT|out of memory|Zone Allocation failed/i.test(
              readFileSync(batchOut + '/driver.stderr.log', 'utf8'),
            )
          assert.equal(run.status, 0, 'Oracle exited: ' + (run.signal ?? run.status))
          const report = reports.get(entry.directory)
          assert(report, 'Missing mutation report')
          const owners = new Set(entry.sources)
          const expectedFiles = full
            ? files
            : [
                ...new Set(
                  catalogRows
                    .filter((row) => row.owns.some((owner) => owners.has(sourceOf(owner))))
                    .map((row) => row.file),
                ),
              ].sort()
          verifyBatch(report, expectedFiles, entry.sources, baseline, files, dir)
          entry.status = 'passed'
        } catch (error) {
          entry.error = String(error)
          if (split) {
            entry.error +=
              '\n' +
              readFileSync(batchOut + '/driver.stderr.log', 'utf8')
                .split('\n')
                .filter((line) =>
                  /SIGKILL|SIGABRT|out of memory|Zone Allocation failed/i.test(line),
                )
                .slice(-3)
                .join('\n')
            entry.status = 'split'
            const children = sourceBatches(entry.sources, Math.ceil(entry.sources.length / 2)).map(
              (childSources, index) => ({
                directory: entry.directory + '-' + (index + 1),
                sources: childSources,
                status: 'pending',
                error: '',
                parent: entry.directory,
              }),
            )
            manifest.splice(manifest.indexOf(entry) + 1, 0, ...children)
            console.warn(
              '::warning::' +
                entry.directory +
                ': resource failure, retrying exact source partitions',
            )
          } else {
            entry.status = 'failed'
            console.error('::error::' + entry.directory + ': ' + entry.error)
            process.exitCode = 1
          }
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
