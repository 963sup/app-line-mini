import assert from 'node:assert/strict'
import { globSync, readFileSync, statSync } from 'node:fs'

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
const layers = ['application', 'contracts', 'domain']
const areas = directories('*')
for (const area of areas) {
  const actual = directories(area + '/*').map((path) => path.split('/')[1])
  assert.deepEqual(
    actual.sort(),
    area === 'platform' ? ['adapters', ...layers] : ['adapters', ...layers, 'ports'],
    'Unexpected context directory in ' + area,
  )
}
const modules = Object.entries(strategy).flatMap(([area, owners]) =>
  Object.entries(owners)
    .filter(([, state]) => state === 'established' || state === 'migrating')
    .map(([owner]) => ({ area, owner })),
)
const paths = registeredPaths(
  strategy,
  areas,
  modules
    .filter(({ area, owner }) => globSync(prefix + area + '/domain/' + owner + '-*.ts').length > 0)
    .map(({ area, owner }) => area + '/' + owner),
)
export const activeOwners = modules.map(({ owner }) => owner).sort()
export function layerRoot(owner: string) {
  const target = paths.get(owner)
  assert(target && activeOwners.includes(owner), 'Unknown or inactive owner ' + owner)
  return prefix + target.split('/')[0]
}
const roles: Record<string, Array<string>> = {
  domain: [
    'policy',
    'aggregate',
    'entity',
    'vo',
    'service',
    'event',
    'specification',
    'factory',
    'repository',
  ],
  application: ['command', 'query', 'service', 'handler', 'read-model'],
  'ports/inbound': ['in-port'],
  'ports/outbound': ['out-port'],
  contracts: ['contract', 'schema', 'api', 'integration-event'],
}

export function ownerOf(file: string) {
  const [area, folder, ...tail] = file.slice(prefix.length).split('/')
  const layer = folder === 'ports' ? folder + '/' + tail.shift() : folder
  const name = tail.shift()
  if (!file.startsWith(prefix) || tail.length || !name || !Object.hasOwn(roles, layer)) return
  const [stem, role, ext, ...extra] = name.split('.')
  if (extra.length || ext !== 'ts' || !roles[layer].includes(role)) return
  const owner = Object.keys(strategy[area] ?? {}).find(
    (key) => stem.startsWith(key + '-') && activeOwners.includes(key),
  )
  if (!owner) return
  const concept = stem.slice(owner.length + 1)
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(concept)) return
  if (concept.startsWith(owner + '-')) return
  if (role === 'api' && !['public', 'client', 'application', 'persistence'].includes(concept))
    return
  return owner
}
// Project transport directories include their owner in these published capabilities.
const qualified = new Set(['project-field', 'project-item', 'project-view'])
export function operationFile(owner: string, capability: string, operation: string) {
  assert(
    !qualified.has(owner + '-' + capability),
    'Use qualified capability ' + owner + '-' + capability,
  )
  const stem =
    owner === capability || (qualified.has(capability) && capability.startsWith(owner + '-'))
      ? capability
      : owner + '-' + capability
  return stem + '-' + operation + '.contract.ts'
}
// Stable IDs and route capabilities are independent of physical depth.
export function contractKey(file: string) {
  const owner = ownerOf(file)
  assert(owner && file.startsWith(layerRoot(owner) + '/contracts/'), file)
  const name = readFileSync(file, 'utf8').match(/^export const (\w+)Contract\b/m)?.[1]
  assert(name, file)
  const operation = name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())
  const suffix = '-' + operation + '.contract.ts'
  assert(file.endsWith(suffix), file)
  const stem = file.slice(file.lastIndexOf('/') + 1, -suffix.length)
  const capability = owner === stem || qualified.has(stem) ? stem : stem.slice(owner.length + 1)
  assert.equal(file, layerRoot(owner) + '/contracts/' + operationFile(owner, capability, operation))
  assert.match(capability, /^[a-z][a-z0-9-]*$/)
  return prefix + owner + '/contracts/operations/' + capability + '/' + operation + '.contract.ts'
}
