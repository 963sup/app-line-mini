import { execFileSync, spawnSync } from 'node:child_process'
import { expect, test } from 'vitest'

const runner = 'scripts/verify/verify-oracle-run.tool.ts'
const list = (...args: string[]) => {
  const output = execFileSync(process.execPath, [runner, '--list', ...args], { encoding: 'utf8' })
  return JSON.parse(output.trim().split('\n').at(-1)!) as { files: string[]; sources: string[] }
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
