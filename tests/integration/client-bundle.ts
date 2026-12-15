import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { Manifest } from 'vite'

const client = 'dist/client'
const manifest: Manifest = JSON.parse(readFileSync(client + '/.vite/manifest.json', 'utf8'))
const membership: Record<string, Array<string>> = JSON.parse(
  readFileSync(client + '/.vite/loading-membership.json', 'utf8'),
)
const projectTable = 'src/app/features/project/views/project-table-view.tsx'
const manifestChunks = Object.values(manifest)
assert.ok(
  Object.hasOwn(manifest, projectTable) &&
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

// Scenarios share immutable build artifacts. Count each chunk per scenario, compress it once.
const gzipSizes = new Map<string, number>()
function gzipBytes(file: string) {
  let size = gzipSizes.get(file)
  if (size === undefined) {
    size = gzipSync(readFileSync(client + '/' + file)).length
    gzipSizes.set(file, size)
  }
  return size
}

function checkGzip(label: string, entries: Array<string>, limit: number, includeIdentity = false) {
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
  const bytes = [...files].reduce((total, file) => total + gzipBytes(file), 0)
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
absent('SPA shell', runtime.modules, /src\/app\/features\/account\/slug\//)
const sessionRoute = 'src/app/layouts/mini-app/mini-app-route.tsx?tsr-split=component'
const authenticatedShell = 'src/app/layouts/mini-app/mini-app-shell.tsx'
const accessSignal = 'src/app/features/account/access-signal/index.ts'
const guestDependencies = ['src/app/features/iam/authorization/index.ts']
const quickSearch = 'src/app/layouts/mini-app/quick-search-navigation.tsx'
assert.deepEqual(
  new Set(manifest[sessionRoute].dynamicImports),
  new Set([...guestDependencies, authenticatedShell, accessSignal, quickSearch]),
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
  'src/app/pages/global/home-route.tsx?tsr-split=component',
]
const guest = checkGzip('Guest Mini App home static JavaScript', homeKeys, 165_000)
const authenticated = checkGzip(
  'Authenticated Mini App home static JavaScript',
  [...homeKeys, authenticatedShell],
  265_000,
)

// Inspect emitted module membership, not only filenames or the number of chunks.
const dialogsOnly =
  /src\/app\/(?:widgets\/resource-search\/quick-search|features\/account\/profile\/status-dialog|features\/account\/ownership\/create-owner-account)\.tsx$|src\/app\/layouts\/mini-app\/quick-search-navigation\.tsx$/
const interactionOnly =
  /(?:src\/app\/features\/repository\/(?:issue-template\/|issue\/issue-template|repository\/repository-creation-dialog)|src\/app\/features\/account\/achievement\/|src\/app\/features\/conversation\/conversation\/(?:conversation-calendar|digest-settings|expense-evidence-form|conversation-tools)|src\/shadcn\/components\/ui\/calendar\.tsx|node_modules\/(?:@tanstack\/(?:react-form|form-core)|react-day-picker)\/)/
const insightsOnly =
  /(?:src\/app\/features\/repository\/insights\/insight-chart|node_modules\/@tanstack\/charts\/)/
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

// Direct entry may render guest feedback, but must not activate an authenticated page.
const privatePages = [
  ['pages/global/browse-route', 'global/browse-page'],
  ['pages/explore/explore-route', 'explore/explore-page'],
  ['pages/explore/search-route', 'explore/search-page'],
  ['pages/profile/current-profile-route', 'profile/current-profile-page'],
  ['pages/profile/account-profile-route', 'profile/account-profile-page'],
] as const
for (const [route, page] of privatePages) {
  const routeKey = 'src/app/' + route + '.tsx?tsr-split=component'
  const pageKey = 'src/app/pages/' + page + '.tsx'
  assert.ok(
    manifest[routeKey]?.dynamicImports?.includes(pageKey),
    'Authenticated page must have a deferred route entry: ' + pageKey,
  )
  const label = 'Guest direct entry (Auth bootstrap, before LIFF): ' + route
  const closure = checkGzip(
    label,
    [
      ...shellKeys,
      sessionRoute,
      ...guestDependencies,
      routeKey,
      'src/infrastructure/integrations/firebase/client/auth/auth.browser.ts',
    ],
    195_000,
    true,
  )
  for (const [, deferred] of privatePages)
    assert.ok(
      !closure.modules.has('src/app/pages/' + deferred + '.tsx'),
      label + ' includes authenticated page ' + deferred,
    )
  absent(label, closure.modules, liveOnly)
  absent(label, closure.modules, /src\/app\/features\/account\/address-links\//)
  absent(label, closure.modules, interactionOnly)
  absent(label, closure.modules, dialogsOnly)
  absent(label, closure.modules, financeOnly)
  absent(label, closure.modules, insightsOnly)
}

// Session navigation needs query keys, not member management UI or its RPC.
absent(
  'Session',
  authenticated.modules,
  /src\/app\/features\/iam\/(?:membership|grant)\/|src\/routes\/functions\/iam\/membership\//,
)

// A warm authenticated home activates identity, access monitoring and visible home content.
// A closed mobile drawer does not mount the desktop navigation's resource lists.
const autoHome = [
  'src/infrastructure/integrations/firebase/client/auth/auth.browser.ts',
  accessSignal,
  'src/app/features/conversation/timeline/index.ts',
  'src/app/pages/global/home-content.tsx',
]
const desktopSidebar = [
  'src/app/features/account/directory/account-switcher.tsx',
  'src/app/features/project/project/index.ts',
]
const personalSidebar = 'src/app/features/repository/repository/personal-sidebar.tsx'
const organizationSidebar = 'src/app/features/repository/repository/sidebar-repositories.tsx'
const projectContents = 'src/app/features/project/project/sidebar-project-items.tsx'
for (const currentEntry of [
  ...autoHome,
  ...desktopSidebar,
  personalSidebar,
  organizationSidebar,
  projectContents,
])
  assert.ok(
    Object.hasOwn(manifest, currentEntry) &&
      manifestChunks.some((chunk) => chunk.dynamicImports?.includes(currentEntry)),
    'Activation entry missing: ' + currentEntry,
  )

const mobile = checkGzip(
  'Authenticated mobile home activated JavaScript (drawer closed)',
  [...homeKeys, authenticatedShell, ...autoHome],
  455_000,
  true,
)
absent(
  'Mobile home',
  mobile.modules,
  /node_modules\/@tanstack\/(?:react-db|db|db-ivm)\/|src\/app\/features\/(?:account\/directory\/account-switcher|repository\/repository\/sidebar-repositories|project\/project\/sidebar-projects)\.tsx$/,
)

const sharedDesktop = [...homeKeys, authenticatedShell, ...autoHome, ...desktopSidebar]
const organization = checkGzip(
  'Authenticated organization desktop home JavaScript',
  [...sharedDesktop, organizationSidebar],
  465_000,
  true,
)
absent(
  'Organization home',
  organization.modules,
  /node_modules\/@tanstack\/(?:react-db|db|db-ivm)\/|repository-directory\.tsx$/,
)
const desktopKeys = [...sharedDesktop, personalSidebar]
const desktop = checkGzip(
  'Authenticated desktop home activated JavaScript (projects collapsed)',
  desktopKeys,
  532_000,
  true,
)
absent(
  'Collapsed desktop',
  desktop.modules,
  /src\/app\/features\/project\/project\/sidebar-project-items\.tsx$/,
)
const expanded = checkGzip(
  'Authenticated desktop home with project contents JavaScript',
  [...desktopKeys, projectContents],
  532_000,
  true,
)
for (const [label, closure] of [
  ['Mobile home', mobile],
  ['Organization home', organization],
  ['Desktop home', desktop],
  ['Expanded desktop', expanded],
] as const) {
  absent(label, closure.modules, interactionOnly)
  absent(label, closure.modules, dialogsOnly)
  absent(label, closure.modules, financeOnly)
  absent(label, closure.modules, insightsOnly)
}

// A closed mobile drawer does not need repository/project navigation or another account's
// personal achievement collection. Count the active profile tab, including overview contributions.
const profileBase = [
  ...shellKeys,
  sessionRoute,
  ...guestDependencies,
  authenticatedShell,
  'src/infrastructure/integrations/firebase/client/auth/auth.browser.ts',
  accessSignal,
]
const profileTabModules = {
  overview: 'src/app/features/repository/contribution/profile-contributions.tsx',
  stars: 'src/app/features/repository/star/repository-stars.tsx',
  repositories: 'src/app/features/repository/repository/repository-rows.tsx',
  projects: 'src/app/features/project/project/owner-projects.tsx',
} as const

// Shared async modules can have generated manifest keys rather than source-path keys.
function profileTabEntry(module: string) {
  const files = Object.entries(membership).filter(([, modules]) => modules.includes(module))
  assert.equal(files.length, 1, 'Expected one emitted module: ' + module)
  const key = keysByFile.get(files[0][0])
  assert.ok(key, 'Missing manifest entry for ' + module)
  assert.ok(
    manifestChunks.some((chunk) => chunk.dynamicImports?.includes(key)),
    'Missing on-demand import for ' + module,
  )
  return key
}

const unrelatedProfile =
  /src\/app\/features\/(?:account\/(?:gists|sponsors|governance|ownership)\/|iam\/(?:membership|grant)\/|repository\/(?:issue-template\/|issue\/issue-template|repository\/repository-creation-dialog))|node_modules\/@tanstack\/(?:react-form|form-core)\//
const profileScenarios = [
  ['pages/profile/current-profile-route', 'current-profile-page', 'overview', 535_000],
  ['pages/profile/current-profile-route', 'current-profile-page', 'stars', 535_000],
  ['pages/profile/current-profile-route', 'current-profile-page', 'repositories', 535_000],
  ['pages/profile/current-profile-route', 'current-profile-page', 'projects', 545_000],
  ['pages/profile/account-profile-route', 'account-profile-page', 'overview', 455_000],
  ['pages/profile/account-profile-route', 'account-profile-page', 'stars', 455_000],
] as const
for (const [route, page, tab, limit] of profileScenarios) {
  const label = 'Authenticated mobile ' + page + ' ' + tab
  const closure = checkGzip(
    label,
    [
      ...profileBase,
      'src/app/' + route + '.tsx?tsr-split=component',
      'src/app/pages/profile/' + page + '.tsx',
      profileTabEntry(profileTabModules[tab]),
    ],
    limit,
    true,
  )
  assert.ok(closure.modules.has(profileTabModules[tab]), label + ' missing active tab')
  for (const [otherTab, module] of Object.entries(profileTabModules)) {
    // Repository rows render the same StarToggle used by the star list module.
    if (otherTab === tab || (tab === 'repositories' && otherTab === 'stars')) continue
    assert.ok(!closure.modules.has(module), label + ' includes inactive tab ' + otherTab)
  }
  absent(label, closure.modules, /src\/app\/features\/account\/directory\/account-switcher\.tsx$/)
  absent(label, closure.modules, unrelatedProfile)
  absent(label, closure.modules, dialogsOnly)
  absent(label, closure.modules, financeOnly)
  absent(label, closure.modules, insightsOnly)
  if (page === 'account-profile-page')
    absent(
      label,
      closure.modules,
      /node_modules\/@tanstack\/(?:react-db|db|db-ivm)\/|src\/app\/features\/account\/(?:achievement\/|profile\/personal-profile\.tsx$)/,
    )
}
