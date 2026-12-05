import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { lstatSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

function sourcePaths(base) {
  const listed = execFileSync(
    'git',
    base === undefined
      ? ['ls-files', '--cached', '--others', '--exclude-standard', '-z']
      : ['diff', '--name-only', '-z', '--diff-filter=ACMR', base, 'HEAD', '--'],
    { encoding: 'utf8' },
  )
  return [...new Set(listed.split('\0'))].filter((path) => {
    if (!/\.(?:[cm]?[jt]s|[jt]sx|css)$/.test(path)) return false
    if (path.startsWith('src/shadcn/') || path === 'src/routeTree.gen.ts') return false
    if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) return false
    return !readFileSync(path, 'utf8').startsWith('// feature:new registration ')
  })
}

const explicit = process.argv.slice(2)
const againstBase = explicit[0] === '--base'
if (againstBase) {
  assert.ok(explicit.length === 2 && /^[a-f0-9]{7,64}$/i.test(explicit[1]), '--base 需要 Git SHA')
}
const direct = explicit.length > 0 && !againstBase
const args = direct ? explicit : sourcePaths(explicit[1])
if (args.length) {
  const prettier = fileURLToPath(import.meta.resolve('prettier/bin/prettier.cjs'))
  const checked = spawnSync(
    process.execPath,
    [prettier, '--check', ...(direct ? args : ['--', ...args])],
    { stdio: 'inherit' },
  )
  if (checked.error) throw checked.error
  process.exitCode = checked.status ?? 1
} else {
  console.log('沒有需要檢查格式的原始碼')
}
