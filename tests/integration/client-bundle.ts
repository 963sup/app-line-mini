import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { Manifest } from 'vite'

const client = 'dist/client'
const manifest: Manifest = JSON.parse(readFileSync(client + '/.vite/manifest.json', 'utf8'))
const projectTable = 'src/app/features/project/views/project-table-view.tsx'
const manifestChunks = Object.values(manifest)
assert.ok(
  manifest[projectTable] &&
    manifestChunks.some((chunk) => chunk.dynamicImports?.includes(projectTable)),
  'Project table must have an on-demand entry',
)
assert.ok(
  !manifestChunks.some((chunk) => chunk.imports?.includes(projectTable)),
  'Project table must be loaded through the shared async renderer',
)
const chunks = readdirSync(client + '/assets', { recursive: true, encoding: 'utf8' }).filter(
  (file) => file.endsWith('.js'),
)
assert.ok(chunks.length, 'Client build must emit JavaScript')
const oversized = chunks
  .map((file) => ({ file, bytes: statSync(client + '/assets/' + file).size }))
  .filter(({ bytes }) => bytes > 500_000)
assert.deepEqual(oversized, [], 'Client chunks exceed 500,000 minified bytes')

const shell = readFileSync(client + '/_shell.html', 'utf8')
const shellFiles = Array.from(
  shell.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g),
  (match) => match[1],
)
assert.ok(shellFiles.length, 'SPA shell must reference JavaScript')
const keysByFile = new Map(Object.entries(manifest).map(([key, chunk]) => [chunk.file, key]))
const shellKeys = shellFiles.map((file) => {
  const key = keysByFile.get(file)
  assert.ok(key, 'SPA shell chunk missing from Vite manifest: ' + file)
  return key
})

function checkGzip(label: string, entries: string[], limit: number) {
  const visited = new Set<string>()
  const files = new Set<string>()
  const pending = [...entries]
  for (const key of pending) {
    if (visited.has(key)) continue
    visited.add(key)
    const chunk = manifest[key]
    assert.ok(chunk, 'Chunk missing from Vite manifest: ' + key)
    assert.ok(
      !/\/node_modules\/@line\/liff\/|\/firebase\/client\/auth\/auth\.browser\.ts$/.test(key),
      'Identity SDK must remain on demand: ' + key,
    )
    files.add(chunk.file)
    pending.push(...(chunk.imports ?? []))
  }
  const bytes = [...files].reduce(
    (total, file) => total + gzipSync(readFileSync(client + '/' + file)).length,
    0,
  )
  console.log(`${label}: ${bytes} / ${limit} gzip bytes (${files.size} JavaScript chunks)`)
  assert.ok(bytes <= limit, `${label} exceeds ${limit} gzip bytes`)
}

checkGzip('SPA shell JavaScript', shellKeys, 195_000)
const sessionRoute = 'src/routes/_mini-app/route.tsx?tsr-split=component'
const authenticatedShell = 'src/app/layouts/workspace/workspace-shell.tsx'
const guestDependencies = manifest[sessionRoute].dynamicImports?.filter(
  (key) => key !== authenticatedShell,
)
assert.ok(guestDependencies?.length, 'Guest session entry must include identity UI')
const homeKeys = [
  ...shellKeys,
  sessionRoute,
  ...guestDependencies,
  'src/routes/_mini-app/index.tsx?tsr-split=component',
]
checkGzip('Guest Mini App home static JavaScript', homeKeys, 220_000)
checkGzip(
  'Authenticated Mini App home static JavaScript',
  [...homeKeys, authenticatedShell],
  500_000,
)
