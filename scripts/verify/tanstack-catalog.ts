import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const url = 'https://tanstack.com/api/data/libraries'
const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })
assert.ok(response.ok, 'TanStack catalog returned HTTP ' + response.status)
const catalog = await response.json() as { libraries: { name: string }[] }
const matrix = readFileSync('docs/architecture/tanstack.md', 'utf8')
const rows = [...matrix.matchAll(/^\| ([A-Z][A-Za-z]+) \| ([a-z][a-z0-9/-]*)/gm)]
assert.ok(catalog.libraries.length && rows.length, 'Missing library catalog or capability matrix')
assert.deepEqual(rows.map(row => 'TanStack ' + row[1]).sort(), catalog.libraries.map(lib => lib.name).sort(),
  'Update the capability matrix for the current official catalog')

const installed = new Set<string>()
for (const path of ['package.json', 'tools/tanstack/package.json']) {
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  for (const pkg of Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })) installed.add(pkg)
}
for (const [, product, entry] of rows) {
  assert.ok(installed.has('@tanstack/' + entry.split('/')[0]), product + ' has no declared primary package')
}
console.log(catalog.libraries.length + ' official products represented with installed entry points')
