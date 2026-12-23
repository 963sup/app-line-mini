import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import {
  verifyOracleLintToolchain,
  verifyWorkspaceLockfiles,
} from '../../scripts/verify/verify-oracle-run.tool.ts'

const runner = 'scripts/verify/verify-oracle-run.tool.ts'
const list = (...args: Array<string>) => {
  const output = execFileSync(process.execPath, [runner, '--list', ...args], { encoding: 'utf8' })
  return JSON.parse(output.trim().split('\n').at(-1)!) as {
    files: Array<string>
    sources: Array<string>
  }
}

test('registered law, context and source select the same owning file and full source', () => {
  const file = 'tests/oracles/preference/preference-interface-locale.oracle.test.ts'
  const source = 'src/contexts/platform/domain/preference-localization-interface-locale.vo.ts'
  const expected = { files: [file], sources: [source] }
  expect(list('--law', 'PREF-LOCALE-01')).toEqual(expected)
  expect(list('--context', 'preference')).toEqual(expected)
  expect(list('--context', 'preference/localization')).toEqual(expected)
  expect(list('--source', source)).toEqual(expected)
  expect(list('--context', 'platform').files).toContain(file)
  expect(list().files).toContain(file)
  expect(list().sources).toContain(source)
})

test('ambiguous and missing selectors fail rather than claiming empty verification', () => {
  for (const args of [
    ['--law', 'unknown'],
    ['--context', 'unknown'],
    ['--source', 'src/nonexistent.ts'],
    ['--law', ''],
    ['--law', 'PREF-LOCALE-01', '--context', 'preference'],
  ]) {
    expect(spawnSync(process.execPath, [runner, '--list', ...args]).status).not.toBe(0)
  }
})

test('a diff with unbounded inputs selects the entire inventory', () => {
  expect(list('--diff-base', 'HEAD')).toEqual(list())
})

test('Oracle environment check detects missing independent lint installation and version drift', () => {
  const root = mkdtempSync(join(tmpdir(), 'oracle-lint-check-'))
  const write = (path: string, value: unknown) =>
    writeFileSync(join(root, path), JSON.stringify(value))
  try {
    const dependencies = { eslint: '10.17.0' }
    write('package.json', { name: 'oracle-lint-fixture', private: true, dependencies })
    const lock = (version: string) =>
      writeFileSync(
        join(root, 'pnpm-lock.yaml'),
        `lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      eslint:
        specifier: ${version}
        version: ${version}
packages:
  eslint@${version}:
    resolution: {integrity: sha512-dummy}
snapshots:
  eslint@${version}: {}
`,
      )
    lock('10.0.0')
    expect(() => verifyOracleLintToolchain(root)).toThrow('Oracle lint lock drift')
    lock('10.17.0')
    expect(() => verifyOracleLintToolchain(root)).toThrow('missing from Oracle lint toolchain')
    mkdirSync(join(root, 'node_modules/eslint/bin'), { recursive: true })
    write('node_modules/eslint/package.json', { version: '10.0.0' })
    expect(() => verifyOracleLintToolchain(root)).toThrow('eslint drift')
    write('node_modules/eslint/package.json', { version: '10.17.0' })
    expect(() => verifyOracleLintToolchain(root)).toThrow('Oracle lint executable missing')
    writeFileSync(join(root, 'node_modules/eslint/bin/eslint.js'), '')
    expect(() => verifyOracleLintToolchain(root)).not.toThrow()
    expect(() => verifyOracleLintToolchain(root, { eslint: '10.0.0' })).toThrow(
      'differs between Oracle toolchains',
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('workspace package locks are unique without confusing skill provenance with dependency locks', () => {
  expect(() => verifyWorkspaceLockfiles(['pnpm-lock.yaml', 'skills-lock.json'])).not.toThrow()
  for (const extra of [
    'tooling/oracle-lint/package-lock.json',
    'nested/pnpm-lock.yaml',
    'yarn.lock',
    'bun.lockb',
  ]) {
    expect(() => verifyWorkspaceLockfiles(['pnpm-lock.yaml', extra])).toThrow(
      'single root package dependency lockfile',
    )
  }
  expect(() => verifyWorkspaceLockfiles(['skills-lock.json'])).toThrow(
    'single root package dependency lockfile',
  )
})

test('the installed lint parser and its AST implementation resolve the pinned workspace TypeScript', () => {
  expect(() => verifyOracleLintToolchain()).not.toThrow()
})
