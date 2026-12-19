import assert from 'node:assert/strict'
import { existsSync, globSync, readFileSync } from 'node:fs'

const strategy: Record<string, Record<string, string>> = JSON.parse(
  readFileSync('src/contexts/strategy.json', 'utf8'),
)
const paths = new Map<string, string>()
for (const [area, owners] of Object.entries(strategy)) {
  assert.match(area, /^[a-z][a-z-]*$/)
  for (const [owner, state] of Object.entries(owners)) {
    assert.match(owner, /^[a-z][a-z-]*$/)
    assert(!paths.has(owner) && ['established', 'candidate', 'planned'].includes(state), owner)
    paths.set(owner, area + '/' + owner)
  }
}
const prefix = 'src/contexts/'
export function resolveOwner(owner: string, exists: (file: string) => boolean = existsSync) {
  const target = paths.get(owner)
  assert(target, 'Unregistered context ' + owner)
  const roots = [prefix + owner, prefix + target].filter((root) => exists(root + '/domain'))
  assert.equal(roots.length, 1, 'Expected one active domain for ' + owner)
  return roots[0]
}
export function activeRoots() {
  const roots = globSync('src/contexts/{*,*/*}/domain')
    .map((path) => path.slice(0, -7))
    .sort()
  for (const root of roots) assert.equal(resolveOwner(root.split('/').at(-1)!), root)
  return roots
}
// Retained public IDs are keyed by logical owner, independent of physical depth.
export function contractKey(file: string) {
  const match =
    /^src\/contexts\/(?:[a-z-]+\/)?([a-z-]+)\/(contracts\/operations\/.+\.contract\.ts)$/.exec(file)
  assert(match && file === resolveOwner(match[1]) + '/' + match[2], file)
  return prefix + match[1] + '/' + match[2]
}
