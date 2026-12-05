// Only this disposable project receives a generated operation.
import { execFileSync, spawn } from 'node:child_process'
import {
  cpSync,
  readFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { basePort } from './ports.ts'
import { mockSubject } from '../../config/mock-values.ts'
import { mockChannelId } from '../authentication/verify-mock.ts'
import { createServer, preview } from 'vite'

const sandbox = mkdtempSync(join(tmpdir(), 'line-browser-'))
const root = process.cwd()
process.on('exit', () => rmSync(sandbox, { recursive: true, force: true }))
for (const file of [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'src/start.ts',
  'src/router.tsx',
  'src/integrations',
  'src/contexts',
  'src/composition',
  'mocks',
  'src/shadcn',
  'src/layouts',
  'src/styles.css',
  'src/routes/__root.tsx',
  'src/routes/_workspace/-workspace-context.ts',
  'src/routes/-tanstack-devtools.tsx',
  'src/routes/api/line/webhook.ts',
  'src/routes/api/firebase-session.ts',
  'src/routes/api/firebase-token.ts',
]) {
  cpSync(file, join(sandbox, file), {
    recursive: true,
    filter: file => !file.split('/').includes('tests'),
  })
}
symlinkSync(resolve('node_modules'), join(sandbox, 'node_modules'), 'dir')
execFileSync(
  process.execPath,
  [resolve('scripts/generate/feature.ts'), resolve('mocks/fixtures/command.json')],
  { cwd: sandbox },
)
function fixture(path: string, content: string) {
  const file = join(sandbox, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
}
fixture('src/routes/projects.$ownerId.$projectNumber.tsx', `
import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/projects/$ownerId/$projectNumber')({})
`)
fixture(
  'mocks/fixtures/lookup.json',
  JSON.stringify({
    productionEnabled: true,
    context: 'fixture',
    operation: 'lookup',
    title: '查詢',
    kind: 'query',
    actor: 'anonymous',
    audience: 'public',
    resource: '測試',
    permission: '公開',
    fallback: '稍後重試',
    domain: false,
    dependency: 'none',
    api: ['rpc'],
    method: 'GET',
    page: '/lookup',
    ui: true,
    line: {
      liff: JSON.parse(readFileSync(join(root, 'scripts/generate/feature.schema.json'), 'utf8'))
        .properties.line.properties.liff.items.enum,
    },
    richMenu: false,
    tests: false,
    searchParams: ['term'],
    staleTimeMs: 60000,
  }),
)
execFileSync(
  process.execPath,
  [resolve('scripts/generate/feature.ts'), 'mocks/fixtures/lookup.json'],
  { cwd: sandbox },
)
fixture(
  'src/contexts/fixture/application/queries/lookup.ts',
  `
let sequence = 0
export function execute(_actor: unknown, data: Record<string, string>) {
  return { status: JSON.stringify({ fields: data, sequence: ++sequence }) }
}`,
)
fixture('src/routes/_workspace.tsx', `import {createFileRoute,Outlet,useRouter} from '@tanstack/react-router'
import {useCallback} from 'react'
import {MiniAppAccess,SignOutButton} from '../contexts/iam/ui'
import {WorkspaceContext} from './_workspace/-workspace-context'
export const Route = createFileRoute('/_workspace')({component: Layout})
function Layout() {
  const router = useRouter()
  const changed = useCallback(() => { void router.invalidate() }, [router])
  return <section aria-label="工作區"><MiniAppAccess onIdentityChange={changed} guestContent={<Outlet/>}>{(account,refreshSession) =>
    <WorkspaceContext.Provider value={{account,refreshSession,resourceOwners:[]}}><SignOutButton/><Outlet/></WorkspaceContext.Provider>
  }</MiniAppAccess></section>
}`)
const detail = {
  ...JSON.parse(readFileSync(join(sandbox, 'mocks/fixtures/lookup.json'), 'utf8')),
  operation: 'detail',
  page: '/projects/$projectId',
}
fixture('detail.json', JSON.stringify({ ...detail, pageLayout: 'workspace', tanstack: ['react-query'] }))
execFileSync(process.execPath, [resolve('scripts/generate/feature.ts'), 'detail.json'], {
  cwd: sandbox,
})
fixture(
  'src/contexts/fixture/application/queries/detail.ts',
  readFileSync(join(sandbox, 'src/contexts/fixture/application/queries/lookup.ts'), 'utf8'),
)
// Two independent operations share the resource only through their business inputs and results.
const issueQuery = {
  ...detail,
  operation: 'read-issue',
  pageLayout: 'workspace',
  title: 'Issue',
  page: '/repos/$repo/issues/$issue',
  actor: 'line-user',
  audience: 'actor',
  dependency: 'adapter',
  method: 'POST',
  api: ['http'],
  searchParams: undefined,
  staleTimeMs: undefined,
  line: undefined,
}
const closeIssue = {
  ...issueQuery,
  pageLayout: undefined,
  operation: 'close-issue',
  title: '關閉 Issue',
  kind: 'command',
  page: undefined,
  idempotency: {
    strategy: 'natural-key',
    fields: ['repo', 'issue', 'version'],
    meaning: '只關閉同一版本一次',
  },
}
for (const decision of [issueQuery, closeIssue]) {
  fixture('issue-input.json', JSON.stringify(decision))
  execFileSync(process.execPath, [resolve('scripts/generate/feature.ts'), 'issue-input.json'], {
    cwd: sandbox,
  })
}
fixture(
  'src/contexts/fixture/adapters/in/close-issue.input.ts',
  `
import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const fields = resourceFields(input, ['repo', 'issue'])
  if (!input || typeof input !== 'object' || !('version' in input) || !Number.isSafeInteger(input.version)) throw Error('version')
  return { repo: fields.repo, issue: fields.issue, version: Number(input.version) }
}`,
)
fixture(
  'src/contexts/fixture/adapters/out/issues.server.ts',
  `
import { identityFirestore } from '../../../../integrations/firebase/admin/identity.server.ts'
export const db = identityFirestore()
export const issueRef = db.doc('scaffoldIssues/i1')

`,
)
fixture(
  'src/contexts/fixture/adapters/out/read-issue.server.ts',
  `
import { issueRef } from './issues.server.ts'
export async function store(input: { repo: string; issue: string }) {
  const issue = (await issueRef.get()).data()
  return issue && issue.repo === input.repo && issue.id === input.issue
    ? { status: 'ok', issue } : { status: 'not-found' }
}`,
)
fixture(
  'src/contexts/fixture/adapters/out/close-issue.server.ts',
  `
import { db, issueRef } from './issues.server.ts'
export function store(input: { repo: string; issue: string; version: number }) {
  return db.runTransaction(async transaction => {
    const issue = (await transaction.get(issueRef)).data()
    if (!issue || issue.repo !== input.repo || issue.id !== input.issue) return { status: 'not-found' }
    if (issue.state !== 'open' || issue.version !== input.version) return { status: 'conflict' }
    transaction.update(issueRef, { state: 'closed', version: input.version + 1 })
    return { status: 'ok' }
  })
}`,
)
process.env.FIXTURE_REPO_OWNER = mockSubject
process.env.FIXTURE_LINE_CHANNEL = mockChannelId
fixture('src/integrations/line/fixture-identity.server.ts', `
import { uidForRegisteredLineUser } from '../firebase/admin/identity.server.ts'

export async function lineAccountForPrincipal(principal: { subject: string }) {
  const channel = process.env.FIXTURE_LINE_CHANNEL
  const account = process.env.FIXTURE_REPO_OWNER
  if (channel && account && await uidForRegisteredLineUser(channel, account) === principal.subject) return account
  return undefined
}
`)

for (const [operation, layer] of [
  ['read-issue', 'queries'],
  ['close-issue', 'commands'],
]) {
  fixture(
    'src/contexts/fixture/application/' + layer + '/' + operation + '.ts',
    `
export function execute<Input, Result>(actor: { subject: string } | undefined, input: Input, store: (data: Input) => Result) {
  if (!actor) return { status: 'unauthenticated' }
  return store(input)
}`,
  )
  fixture(
    'src/contexts/fixture/composition/' + operation + '.server.ts',
    `
import { execute } from '../application/${layer}/${operation}.ts'
import { store } from '../adapters/out/${operation}.server.ts'
import { lineAccountForPrincipal } from '../../../integrations/line/fixture-identity.server.ts'
export async function perform(actor: { subject: string }, input: Parameters<typeof store>[0]) {
  const identity = await lineAccountForPrincipal(actor)
  if (!identity || identity !== process.env.FIXTURE_REPO_OWNER) return { status: 'forbidden' }
  return execute(actor, input, store)
}`,
  )
}
fixture(
  'src/contexts/fixture/ui/read-issue.tsx',
  `
import { Page as CloseIssue } from './close-issue'
import type { OperationResult } from '../../../integrations/http/operation'
export function Page({ result, onRefresh }: { result: OperationResult; onRefresh?: () => Promise<void> }) {
  const issue = result.issue
  if (!issue || typeof issue !== 'object' || Array.isArray(issue)) return null
  if (typeof issue.repo !== 'string' || typeof issue.id !== 'string' || typeof issue.version !== 'number') return null
  return <><h1>{issue.id} · {String(issue.state)} · v{issue.version}</h1>
    {issue.state === 'open' && <CloseIssue input={{ repo: issue.repo, issue: issue.id, version: issue.version }} onSuccess={onRefresh} />}</>
}`,
)
const notes = {
  productionEnabled: true,
  context: 'fixture',
  actor: 'line-user',
  audience: 'actor',
  resource: '個人記事',
  permission: '本人',
  fallback: '重新登入',
  domain: false,
  dependency: 'none',
  ui: true,
  api: ['http'],
  richMenu: false,
  tests: false,
}
for (const decision of [
  {
    ...notes,
    operation: 'add-note',
    title: '新增記事',
    kind: 'command',
    page: '/notes/new',
    tanstack: ['react-form'],
    idempotency: {
      strategy: 'natural-key',
      fields: ['subject', 'title'],
      meaning: '同一人同名記事只記一次',
    },
  },
  {
    ...notes,
    operation: 'list-notes',
    title: '我的記事',
    kind: 'query',
    page: '/notes',
    tanstack: ['react-table'],
  },
]) {
  fixture('notes.json', JSON.stringify(decision))
  execFileSync(process.execPath, [resolve('scripts/generate/feature.ts'), 'notes.json'], {
    cwd: sandbox,
  })
}
for (const operation of ['add-note', 'list-notes']) {
  cpSync(
    join(root, 'mocks/fixtures/notes', operation + '.tsx'),
    join(sandbox, 'src/contexts/fixture/ui', operation + '.tsx'),
  )
}
fixture(
  'src/contexts/fixture/adapters/in/add-note.input.ts',
  `
export function parse(input: unknown) {
  if (!input || typeof input !== 'object' || !('title' in input) || typeof input.title !== 'string' || !input.title.trim())
    throw new Error('需要標題')
  return { title: input.title.trim() }
}`,
)
fixture(
  'src/contexts/fixture/application/commands/add-note.ts',
  `
import { notes } from '../notes.ts'
export function execute(actor: { subject: string }, input: Record<string, string>) {
  const entries = notes.get(actor.subject) ?? new Set<string>()
  entries.add(input.title)
  notes.set(actor.subject, entries)
  return { status: 'ok' }
}`,
)
fixture(
  'src/contexts/fixture/application/notes.ts',
  'export const notes = new Map<string, Set<string>>()',
)
fixture(
  'src/contexts/fixture/application/queries/list-notes.ts',
  `
import { notes } from '../notes.ts'
export function execute(actor: { subject: string }, _input: unknown) {
  return { status: 'ok', items: [...(notes.get(actor.subject) ?? [])].map(title => ({ title })) }
}`,
)
fixture(
  'src/routes/index.tsx',
  `import { ClientOnly, createFileRoute, Link } from '@tanstack/react-router'
export const Route = createFileRoute('/')({ component: () => <ClientOnly><Link to="/lookup" search={{term: 'first'}}>查詢</Link></ClientOnly> })`,
)
fixture(
  'src/contexts/fixture/adapters/in/record.input.ts',
  `
export function parse(input: unknown) {
  return { usage: !!(input && typeof input === 'object' && 'usage' in input && input.usage), liffAccessToken: input && typeof input === 'object' && 'liffAccessToken' in input && typeof input.liffAccessToken === 'string' ? input.liffAccessToken : undefined, probe: !!(input && typeof input === 'object' && 'probe' in input && input.probe), restricted: !!(input && typeof input === 'object' && 'restricted' in input && input.restricted) }
}`,
)
fixture(
  'src/contexts/fixture/composition/record.server.ts',
  `
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { lineAccountForPrincipal } from '../../../integrations/line/fixture-identity.server.ts'
import { pushMessage } from '../adapters/out/record.delivery.server.ts'
import { capabilities as botCapabilities } from '../adapters/out/record.bot.server.ts'
import { capabilities as serviceCapabilities } from '../adapters/out/record.notifier.server.ts'
export async function perform(actor: { subject: string }, input: { eventId?: string; restricted?: boolean; probe?: boolean; liffAccessToken?: string; usage?: boolean }) {
  if (input.restricted) return { status: 'forbidden' }
  if (input.usage) return { status: String((await (await botCapabilities()).getMessageQuotaConsumption()).totalUsage) }
  if (input.liffAccessToken) {
    const bot = await botCapabilities()
    const service = await serviceCapabilities()
    const account = await lineAccountForPrincipal(actor)
    if (!account) throw new Error('缺少外部帳號')
    const profile = await bot.getProfile(account)
    const session = await service.startSession(account, input.liffAccessToken)
    const renewed = await service.notifySession(account, session.sessionId, 'fixture_en', {})
    await pushMessage('bf433231-078b-47d4-8ca4-2089a2c07bd7', { to: account, messages: [{ type: 'text', text: 'fixture' }] })
    return { status: profile.displayName + ' · ' + renewed.remainingCount }
  }
  const db = identityFirestore()
  const effect = db.collection('scaffoldEffects').doc(actor.subject)
  return db.runTransaction(async transaction => {
    if ((await transaction.get(effect)).exists) return { status: 'existing' }
    if (input.probe) return { status: 'missing' }
    transaction.create(effect, { actor: actor.subject })
    return { status: 'created' }
  })
}
export async function privatePostback(subject: string, input: { lineSourceId: string; eventId: string }) {
  const actor = { subject }
  if ('subject' in input || 'sourceId' in input || !input.eventId ||
      input.lineSourceId !== await lineAccountForPrincipal(actor)) throw new Error('私人 postback 身分映射錯誤')
  return (await perform(actor, input)).status
}
`,
)
for (const route of [
  '/projects/$ownerId',
  '/projects/$ownerId/$projectNumber/settings',
  '/repositories/$ownerId',
  '/repositories/$ownerId/$repositoryId/actions',
  '/repositories/$ownerId/$repositoryId/actions/runs/$runId',
  '/repositories/$ownerId/$repositoryId/pulse',
  '/repositories/$ownerId/$repositoryId/issues/$issueNumber',
]) {
  fixture('src/routes/' + route.slice(1).replaceAll('/', '.') + '.tsx',
    "import { createFileRoute } from '@tanstack/react-router'\n" +
    'export const Route = createFileRoute(' + JSON.stringify(route) + ')({})')
}


process.chdir(sandbox)
const built = process.argv.includes('--built')
if (!built) {
  const { identityFirestore } = await import('../../../src/integrations/firebase/admin/identity.server.ts')
  await identityFirestore().doc('scaffoldIssues/i1').set({ repo: 'r1', id: 'i1', state: 'open', version: 1 })
}
const platform = built ? undefined : await (await import('./line-api-simulator.ts')).startPlatform()
if (platform) process.env.LINE_MOCK_PLATFORM_URL = platform.baseURL
const listen = { host: '127.0.0.1', port: basePort + (built ? 2 : 1), strictPort: true }
if (built) {
  execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build'], {
    cwd: sandbox,
  })
  execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--noEmit'], {
    cwd: sandbox,
    stdio: 'inherit',
  })
}
const server = built
  ? await preview({ root: sandbox, preview: listen })
  : await createServer({
      root: sandbox,
      mode: 'firebase-local',
      cacheDir: join(sandbox, '.vite-fixture'),
      server: { ...listen, fs: { allow: [sandbox, root] } },
    })
if ('listen' in server) await server.listen()
const worker = built
  ? undefined
  : spawn(process.execPath, [join(root, 'scripts/line/worker.ts'), '--mock'], {
      cwd: sandbox,
      stdio: 'inherit',
    })
process.on('exit', () => worker?.kill())
async function shutdown() {
  worker?.kill()
  await server.close()
  await platform?.close()
  process.chdir(root)
  process.exit(0)
}
process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
