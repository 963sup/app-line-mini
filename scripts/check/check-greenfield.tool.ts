import { checkContextExports } from './check-context-exports.tool.ts'
import { validModulePath } from './check-naming.tool.ts'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const files = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
  { encoding: 'utf8' },
)
  .split('\0')
  .filter((file) => /\.[cm]?[jt]sx?$/i.test(file) && existsSync(file))
const coreWhitelist = new Set(
  [
    ...readFileSync('src/core/README.md', 'utf8')
      .split('## Public Entry Points\n')[1]
      .split('\n## ')[0]
      .matchAll(/\]\(([^)]+\.core\.ts)\)/g),
  ].map((match) => 'src/core/' + match[1]),
)
assert.deepEqual(
  files.filter((file) => file.startsWith('src/core/')).sort(),
  [...coreWhitelist].sort(),
  'Core admission whitelist differs from actual modules',
)
assert.deepEqual(
  files.filter((file) => !validModulePath(file)),
  [],
  'Invalid module paths',
)
checkContextExports(files.filter((file) => /^(src|scripts|tests|mocks)\/.*\.tsx?$/.test(file)))
console.log('Module paths, Core admission and public consumers verified')
