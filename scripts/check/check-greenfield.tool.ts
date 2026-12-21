import './check-context-exports.tool.ts'
import { validModulePath } from './check-naming.tool.ts'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { syntax } from '../operation/operation-contracts.tool.ts'

const retired = new Set([
  'account.register',
  'legacy-closures',
  'revoke-owner',
  'line-rich-menu:grid-v1',
  'saveDraft',
  'reviewPersonal',
])
const violations: Array<string> = []
const files = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
  { encoding: 'utf8' },
).split('\0')
const coreWhitelist = new Set(
  [
    ...readFileSync('src/core/README.md', 'utf8')
      .split('## Public Entry Points\n')[1]
      .split('\n## ')[0]
      .matchAll(/\]\(([^)]+\.core\.ts)\)/g),
  ].map((match) => 'src/core/' + match[1]),
)
assert.deepEqual(
  [
    ...new Set(
      files.filter(
        (file) => file.startsWith('src/core/') && /\.[cm]?[jt]sx?$/i.test(file) && existsSync(file),
      ),
    ),
  ].sort(),
  [...coreWhitelist].sort(),
  'Core admission whitelist differs from actual modules',
)
for (const file of files) {
  if (!file || !existsSync(file)) continue
  if (/\.[cm]?[jt]sx?$/i.test(file) && !validModulePath(file))
    violations.push('Invalid module path: ' + file)
  if (
    !(file.startsWith('src/') || file.startsWith('scripts/check/')) ||
    file === 'scripts/check/check-greenfield.tool.ts'
  )
    continue
  if (
    /(?:publication-backfill|scripts\/check\/(?:announcement-publication|enterprise-teams)\.ts)/.test(
      file,
    )
  )
    violations.push(file)
  if (!/\.tsx?$/.test(file)) continue
  for (const node of syntax(file)) {
    if (
      node.type === 'Identifier' &&
      /^(?:(?:legacy|backfill)(?:[A-Z_]|$)|compatibilityAliases$|creationOnly$|compatibleTeams$)/.test(
        node.name,
      )
    )
      violations.push(file + ' retired identifier ' + node.name)
    if (node.type === 'Literal' && typeof node.value === 'string' && retired.has(node.value))
      violations.push(file + ' retired value ' + node.value)
    if (node.type !== 'LogicalExpression' || (node.operator !== '??' && node.operator !== '||'))
      continue
    const left = member(node.left)
    if (left === 'incarnation' && member(node.right) === 'id')
      violations.push(file + ' team identity fallback')
    if (left === 'ownerGeneration' && node.right?.value === 0)
      violations.push(file + ' inferred ownership generation')
  }
}
assert.deepEqual(violations, [], 'Repository naming or retired contract violations')
console.log('Current internal contracts verified')

function member(node: ReturnType<typeof syntax>[number] | undefined): unknown {
  if (node?.type === 'ChainExpression') return member(node.expression)
  if (node?.type !== 'MemberExpression') return
  return node.computed ? node.property?.value : node.property?.name
}
