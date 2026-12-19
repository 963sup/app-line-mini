import assert from 'node:assert/strict'
import { existsSync, globSync, readFileSync, statSync } from 'node:fs'

const strategy: Record<string, Record<string, string>> = JSON.parse(
  readFileSync('src/contexts/strategy.json', 'utf8'),
)
export function registeredPaths(
  registry: typeof strategy,
  areas: Array<string>,
  contexts: Array<string>,
) {
  assert.deepEqual(
    [...areas].sort(),
    Object.keys(registry).sort(),
    'Unregistered or missing subdomain',
  )
  const expected: Array<string> = []
  const paths = new Map<string, string>()
  for (const [area, owners] of Object.entries(registry)) {
    assert.match(area, /^[a-z][a-z-]*$/)
    for (const [owner, state] of Object.entries(owners)) {
      assert.match(owner, /^[a-z][a-z-]*$/)
      assert(
        !paths.has(owner) &&
          ['established', 'candidate', 'planned', 'migrating', 'historical'].includes(state),
        owner,
      )
      if (state === 'established' || state === 'migrating') expected.push(area + '/' + owner)
      paths.set(owner, area + '/' + owner)
    }
  }
  assert.deepEqual([...contexts].sort(), expected.sort(), 'Context path or activation mismatch')
  return paths
}
const prefix = 'src/contexts/'
const directories = (pattern: string) =>
  globSync(prefix + pattern)
    .filter((path) => statSync(path).isDirectory())
    .map((path) => path.slice(prefix.length))
const paths = registeredPaths(strategy, directories('*'), directories('*/*'))
export function resolveOwner(owner: string) {
  const target = paths.get(owner)
  assert(target, 'Unregistered context ' + owner)
  const root = prefix + target
  assert(existsSync(root + '/domain'), 'Inactive context ' + owner)
  return root
}
export function activeRoots() {
  const roots = directories('*/*')
    .map((path) => prefix + path)
    .sort()
  for (const root of roots) assert.equal(resolveOwner(root.split('/').at(-1)!), root)
  return roots
}
// Retained public IDs are keyed by logical owner, independent of physical depth.
export function contractKey(file: string) {
  const match =
    /^src\/contexts\/[a-z-]+\/([a-z-]+)\/(contracts\/operations\/.+\.contract\.ts)$/.exec(file)
  assert(match && file === resolveOwner(match[1]) + '/' + match[2], file)
  return prefix + match[1] + '/' + match[2]
}
