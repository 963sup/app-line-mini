import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { Manifest } from 'vite'

const client = 'dist/client'
const manifest: Manifest = JSON.parse(readFileSync(client + '/.vite/manifest.json', 'utf8'))
const membership: Record<string, string[]> = JSON.parse(
  readFileSync(client + '/.vite/loading-membership.json', 'utf8'),
)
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

function checkGzip(label: string, entries: string[], limit: number, includeIdentity = false) {
  const visited = new Set<string>()
  const files = new Set<string>()
  const pending = [...entries]
  for (const key of pending) {
    if (visited.has(key)) continue
    visited.add(key)
    const chunk = manifest[key]
    assert.ok(chunk, 'Chunk missing from Vite manifest: ' + key)
    assert.ok(
      includeIdentity ||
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
  const modules = [...files].flatMap((file) => {
    assert.ok(membership[file], 'Missing actual module membership: ' + file)
    return membership[file]
  })
  return { modules: new Set(modules), files, bytes }
}

function absent(label: string, modules: ReadonlySet<string>, excluded: RegExp) {
  const found = [...modules].filter((module) => excluded.test(module))
  assert.deepEqual(found, [], label + ' includes deferred implementation')
}

const runtime = checkGzip('SPA shell JavaScript', shellKeys, 145_000)
const sessionRoute = 'src/app/routes/_mini-app/route.tsx?tsr-split=component'
const authenticatedShell = 'src/app/layouts/mini-app/mini-app-shell.tsx'
const guestDependencies = ['src/app/features/iam/authorization/index.ts']
const quickSearch = 'src/app/routes/_mini-app/-quick-search.tsx'
assert.deepEqual(
  new Set(manifest[sessionRoute].dynamicImports),
  new Set([...guestDependencies, authenticatedShell, quickSearch]),
  'Session imports must be classified as guest, authenticated, or explicitly user-activated',
)
// The root entry and its session feedback must not load the destination shell or business features.
const entry = checkGzip(
  'Root entry static JavaScript',
  [...shellKeys, sessionRoute, ...guestDependencies],
  165_000,
)
absent(
  'Root entry',
  entry.modules,
  /src\/app\/(?:layouts\/mini-app\/mini-app-shell\.tsx|features\/account\/directory\/|pages\/global\/home-page\.tsx)/,
)
const homeKeys = [
  ...shellKeys,
  sessionRoute,
  ...guestDependencies,
  'src/app/routes/_mini-app/home/route.tsx?tsr-split=component',
]
const guest = checkGzip('Guest Mini App home static JavaScript', homeKeys, 165_000)
const authenticated = checkGzip(
  'Authenticated Mini App home static JavaScript',
  [...homeKeys, authenticatedShell],
  285_000,
)

// Inspect emitted module membership, not only filenames or the number of chunks.
const dialogsOnly =
  /src\/app\/features\/(?:explore\/search\/quick-search|account\/profile\/status-dialog|account\/ownership\/create-owner-account)\.tsx$|src\/app\/routes\/_mini-app\/-quick-search\.tsx$/
const interactionOnly =
  /(?:src\/app\/features\/repository\/(?:issue-template\/|issue\/issue-template|repository\/repository-creation-dialog)|src\/app\/features\/account\/achievement\/|src\/app\/features\/conversation\/conversation\/(?:conversation-calendar|digest-settings|expense-evidence-form|conversation-tools)|src\/shadcn\/components\/ui\/calendar\.tsx|node_modules\/(?:@tanstack\/(?:react-form|form-core)|react-day-picker)\/)/
const insightsOnly =
  /(?:src\/app\/features\/repository\/insights\/insight-chart|src\/shadcn\/components\/ui\/chart\.tsx|node_modules\/recharts\/)/
const financeOnly =
  /src\/(?:app\/(?:features\/finance\/(?:budget|disbursement)\/|workflows\/finance\/)|contexts\/finance\/contracts\/operations\/(?:budget|disbursement)\/)/
const liveOnly =
  /(?:src\/infrastructure\/integrations\/firebase\/client\/firestore\/|node_modules\/(?:@firebase\/firestore|firebase\/firestore|@tanstack\/(?:react-db|db|db-ivm))\/)/
for (const [label, closure] of [
  ['Runtime', runtime],
  ['Root entry', entry],
  ['Guest', guest],
  ['Session', authenticated],
] as const) {
  absent(label, closure.modules, interactionOnly)
  absent(label, closure.modules, dialogsOnly)
  absent(label, closure.modules, liveOnly)
  absent(label, closure.modules, financeOnly)
  absent(label, closure.modules, insightsOnly)
}

// Desktop home with an already authenticated session and a nonempty sidebar.
// These named roots are automatically mounted; count them even if imported dynamically.
// The browser demand test guards the actual requests and operation activation.
const autoHome = [
  'src/infrastructure/integrations/firebase/client/auth/auth.browser.ts',
  'src/app/features/account/directory/account-access-signal.ts',
  'src/app/features/repository/repository/sidebar-repositories.tsx',
  'src/app/features/project/project/index.ts',
  'src/app/features/project/project/sidebar-project-items.tsx',
  'src/app/features/conversation/timeline/index.ts',
  'src/app/routes/_mini-app/home/-content.tsx',
]
for (const entry of autoHome)
  assert.ok(
    manifest[entry] && manifestChunks.some((chunk) => chunk.dynamicImports?.includes(entry)),
    'Home activation entry missing: ' + entry,
  )
const activated = checkGzip(
  'Authenticated desktop home activated JavaScript',
  [...homeKeys, authenticatedShell, ...autoHome],
  550_000,
  true,
)
absent('Activated home', activated.modules, interactionOnly)
absent('Activated home', activated.modules, dialogsOnly)

absent('Activated home', activated.modules, financeOnly)
absent('Activated home', activated.modules, insightsOnly)
