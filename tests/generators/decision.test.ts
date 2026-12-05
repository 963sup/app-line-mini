import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { createHash } from 'node:crypto'
import { firestoreTest } from '../support/firestore.ts'
import { openInbox } from '../../src/integrations/line/messaging/inbox/inbox.server.ts'
import { processCommand } from '../../src/integrations/line/messaging/delivery/reply.server.ts'
import { receive } from '../../src/integrations/line/messaging/webhook/receive.server.ts'
import { mockSubject } from '../../mocks/config/mock-values.ts'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import {
  parseDecision,
  plannedComponents,
  paths,
  readCatalog,
  type Decision,
} from '../../scripts/generate/feature-plan.ts'
import fixture from '../../mocks/fixtures/command.json' with { type: 'json' }

test('不相容的受眾、重送、路由、來源與接線組合在寫檔前被拒絕', () => {
  for (const override of [
    { actor: 'anonymous' },
    { staleTimeMs: 1000 },
    { searchParams: ['idToken'] },
    { operation: 'index' },
    { idempotency: '' },
    { kind: 'view' },
    { method: 'GET' },
    { dependency: 'port' },
    { chat: { ...fixture.chat, conversations: ['group'] } },
    { page: '/api/x' },
    { page: '/a/../b' },
    { context: '../x' },
    { api: ['rpc', 'rpc'] },
    { typoo: true },
  ])
    assert.throws(() => parseDecision({ ...fixture, ...override }))
  assert.throws(() =>
    paths(parseDecision({ ...fixture, reuse: { domain: 'src/contexts/fixture/ui/x.ts' } })),
  )
})

test('Rich Menu 超過 20 個功能入口時拒絕目錄', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'menu-contracts-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (let i = 0; i < 21; i++) {
    const operation = 'item' + i
    const plan = { ...fixture, operation, page: '/' + operation, chat: undefined, richMenu: true }
    writeFileSync(join(dir, 'fixture.' + operation + '.json'), JSON.stringify(plan))
    if (i === 19) assert.equal(readCatalog(dir).length, 20)
  }
  assert.throws(() => readCatalog(dir), /20/)
})

test('按契約生成最小展示、聊天、HTTP 與私人 Command，所有輸出可一起建置及型檢', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'decision-build-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  const run = (script: string, ...args: string[]) =>
    spawnSync(process.execPath, [resolve(script), ...args], { cwd: dir, env, encoding: 'utf8' })
  const ok = (result: ReturnType<typeof run>) =>
    assert.equal(result.status, 0, result.stdout + result.stderr)
  function save(path: string, value: string) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), value)
  }
  for (const path of [
    'src/integrations',
    'src/contexts',
    'src/composition',
    'mocks',
    'src/shadcn',
    'src/layouts',
    'src/start.ts',
    'src/router.tsx',
    'src/routes/__root.tsx',
    'src/routes/-tanstack-devtools.tsx',
    'src/styles.css',
    'vite.config.ts',
    'tsconfig.json',
    'package.json',
  ]) {
    cpSync(path, join(dir, path), {
    recursive: true,
    filter: file => !file.split('/').includes('tests'),
  })
  }
  symlinkSync(resolve('node_modules'), join(dir, 'node_modules'), 'dir')
  save('src/routes/projects.$ownerId.$projectNumber.tsx', `
    import { createFileRoute } from '@tanstack/react-router'
    export const Route = createFileRoute('/projects/$ownerId/$projectNumber')({})
  `)

  for (const route of [
    '/projects/$ownerId',
    '/projects/$ownerId/$projectNumber/settings',
    '/repositories/$ownerId',
    '/repositories/$ownerId/$repositoryId/actions',
    '/repositories/$ownerId/$repositoryId/actions/runs/$runId',
    '/repositories/$ownerId/$repositoryId/pulse',
    '/repositories/$ownerId/$repositoryId/issues/$issueNumber',
  ]) {
    save('src/routes/' + route.slice(1).replaceAll('/', '.') + '.tsx',
      "import { createFileRoute } from '@tanstack/react-router'\n" +
      'export const Route = createFileRoute(' + JSON.stringify(route) + ')({})')
  }

  const view: Decision = {
    context: 'help',
    operation: 'guide',
    title: '說明',
    kind: 'view',
    actor: 'anonymous',
    audience: 'public',
    resource: '說明',
    permission: '公開',
    fallback: '閱讀說明',
    domain: false,
    dependency: 'none',
    api: [],
    ui: true,
    page: '/',
    richMenu: false,
    tests: false,
  }
  const generate = (d: Decision) => {
    save('input.json', JSON.stringify(d))
    return run('scripts/generate/feature.ts', 'input.json')
  }
  const schema = JSON.parse(readFileSync('scripts/generate/feature.schema.json', 'utf8'))
  const platforms = schema.properties.line.properties as Record<
    string,
    { items: { enum: string[] } }
  >
  const all = Object.fromEntries(
    Object.entries(platforms).map(([group, choice]) => [group, choice.items.enum]),
  )
  ok(generate({ ...view, line: all, tanstack: ['react-table'] }))
  const ui = paths(view).ui!
  const customUi =
    "import { tableFeatures } from '@tanstack/react-table'\nexport const features = tableFeatures({})\n" +
    readFileSync(join(dir, ui), 'utf8')
  save(ui, customUi)
  ok(run('scripts/generate/sync-feature.ts', 'help.guide'))
  assert.equal(readFileSync(join(dir, ui), 'utf8'), customUi)
  assert.ok(!existsSync(join(dir, 'src/contexts/help/ui/guide.tanstack.ts')))
  assert.equal(
    readFileSync(join(dir, 'package.json'), 'utf8'),
    readFileSync('package.json', 'utf8'),
  )
  assert.throws(() => parseDecision({ ...view, tanstack: ['ai'] }))
  assert.throws(() => parseDecision({ ...view, tanstack: ['react-query', 'react-db'] }))
  assert.deepEqual(Object.keys(paths(view)).sort(), ['page', 'ui'])
  assert.ok(existsSync(join(dir, 'src/contexts/help/language.md')))
  ok(run('scripts/generate/context.ts', 'help'))
  const chat = {
    ...view,
    operation: 'hours',
    ui: false,
    page: undefined,
    chat: {
      text: '營業時間',
      postback: 'hours',
      conversations: ['group'],
      action: 'reply',
      reply: '每日開放',
      format: 'flex',
    },
  } as const
  ok(generate(parseDecision(chat)))
  assert.deepEqual(Object.keys(paths(parseDecision(chat))), ['chat'])
  const chatFile = paths(parseDecision(chat)).chat!
  const { entry } = await import(join(dir, chatFile))
  const flex = entry('').publicReply
  assert.equal(flex.type, 'flex')
  assert.equal(flex.altText, '每日開放')
  assert.equal(flex.contents.body.contents[0].text, '每日開放')
  const replyPage = parseDecision({
    ...chat,
    operation: 'info',
    ui: true,
    page: '/info',
    chat: { ...chat.chat, text: '說明', postback: 'info' },
  })
  ok(generate(replyPage))
  const pageChat = await import(join(dir, paths(replyPage).chat!))
  assert.deepEqual(pageChat.entry('https://example.test').publicReply, flex)
  const location = parseDecision({
    ...chat,
    operation: 'map',
    chat: {
      text: '位置',
      postback: 'map',
      conversations: ['user'],
      action: 'reply',
      message: {
        type: 'location',
        title: '測試',
        address: '測試地址',
        latitude: 25,
        longitude: 121,
      },
    },
  })
  for (const [message, missing] of [
    [{ type: 'text' }, 'text'],
    [{ type: 'textV2', text: '' }, 'minLength'],
    [{ type: 'location', title: '測試' }, 'latitude'],
    [
      {
        type: 'text',
        text: '測試',
        quickReply: { items: [{ type: 'action', action: { type: 'uri', label: '開啟' } }] },
      },
      'uri',
    ],
  ] as const) {
    save('invalid.json', JSON.stringify({ ...location, chat: { ...location.chat, message } }))
    const rejected = run('scripts/generate/feature.ts', 'invalid.json')
    assert.notEqual(rejected.status, 0)
    assert.match(rejected.stderr, new RegExp(missing))
    assert.equal(existsSync(join(dir, paths(location).chat!)), false)
  }
  ok(generate(location))
  assert.deepEqual(
    (await import(join(dir, paths(location).chat!))).entry('').publicReply,
    location.chat?.message,
  )
  const welcome = parseDecision({
    ...chat,
    operation: 'welcome',
    chat: {
      event: 'follow',
      conversations: ['user'],
      action: 'reply',
      reply: '歡迎加入',
    },
  })
  ok(generate(welcome))
  const generated = await import(join(dir, paths(welcome).chat!))
  const { selectEvents } = await import('../../src/integrations/line/messaging/events/events.ts')
  const follow = {
    mode: 'active',
    type: 'follow',
    source: { type: 'user' },
    webhookEventId: 'f1',
    replyToken: 'r1',
  }
  const result = await selectEvents(
    {
      destination: 'channel',
      events: [follow, { ...follow, source: { type: 'group' } }, { ...follow, type: 'unfollow' }],
    },
    [generated.entry('')],
  )
  assert.deepEqual(
    result?.jobs.map((job) => job.message),
    [{ type: 'text', text: '歡迎加入' }],
  )
  assert.equal(result?.ignored, 2)
  assert.notEqual(generate({ ...welcome, operation: 'another-welcome' }).status, 0)
  for (const change of [
    { action: 'private-command' },
    { conversations: ['group'] },
    { event: 'join' },
    { event: 'memberJoined' },
    { text: '混用' },
  ]) {
    assert.throws(() => parseDecision({ ...welcome, chat: { ...welcome.chat, ...change } }))
  }
  const conflict = generate(parseDecision({ ...chat, operation: 'duplicate' }))
  assert.notEqual(conflict.status, 0)
  assert.ok(!existsSync(join(dir, 'src/contexts/help/adapters/in/duplicate.line.ts')))
  const query = parseDecision({
    ...view,
    kind: 'query',
    operation: 'lookup',
    method: 'GET',
    api: ['http'],
    page: '/lookup',
    tests: true,
  })
  ok(generate(query))
  assert.ok(!paths(query).composition)
  for (const transport of ['http', 'rpc'] as const) {
    ok(
      generate(
        parseDecision({
          ...query,
          actor: 'line-user',
          audience: 'actor',
          api: [transport],
          method: 'POST',
          operation: 'private-' + transport,
          page: '/private-' + transport,
        }),
      ),
    )
  }
  const shared = parseDecision({
    ...query,
    operation: 'shared',
    page: '/shared',
    searchParams: ['term'],
    tanstack: ['react-query'],
  })
  ok(generate(shared))
  const sharedFiles = paths(shared)
  const cached = readFileSync(join(dir, sharedFiles.query!), 'utf8')
  const cachedRoute = readFileSync(join(dir, sharedFiles.page!), 'utf8')
  assert.match(cached, /operationQueryOptions\(input\)[\s\S]*useSuspenseQuery\(options, client\)/)
  assert.match(cached, /invalidateQueries\(\{ queryKey: options.queryKey, exact: true \}\)/)
  assert.match(cachedRoute, /ensureQueryData\(operationQueryOptions\(deps\)\)/)
  assert.doesNotMatch(cachedRoute, /function operationQueryOptions|useSuspenseQuery/)
  ok(run('scripts/generate/sync-feature.ts', 'help.shared'))
  assert.equal(readFileSync(join(dir, sharedFiles.query!), 'utf8'), cached)
  assert.equal(readFileSync(join(dir, sharedFiles.page!), 'utf8'), cachedRoute)

  const sharedAgain = {
    ...shared,
    operation: 'shared-again',
    page: '/shared-again',
    reuse: { useCase: sharedFiles.useCase!, queryOptions: sharedFiles.queryOptions! },
  }
  ok(generate(sharedAgain))
  const secondCache = paths({ ...sharedAgain, reuse: undefined })
  assert.ok(!existsSync(join(dir, secondCache.queryOptions!)))
  const sharedPlan = 'docs/features/help.shared.json'
  save(sharedPlan, JSON.stringify({ ...shared, tanstack: undefined }))
  const stillUsed = run('scripts/generate/sync-feature.ts', 'help.shared')
  assert.notEqual(stillUsed.status, 0)
  assert.match(stillUsed.stderr, /仍由 help.shared-again 使用/)
  assert.equal(readFileSync(join(dir, sharedFiles.query!), 'utf8'), cached)
  assert.equal(readFileSync(join(dir, sharedFiles.page!), 'utf8'), cachedRoute)
  save(sharedPlan, JSON.stringify(shared))
  assert.match(
    readFileSync(join(dir, secondCache.query!), 'utf8'),
    /from ".*shared\.query-options\.ts"/,
  )

  const crossPage = {
    ...view,
    operation: 'project-preview',
    pageLayout: 'workspace' as const,
    page: '/project-preview',
    reuse: { ui: 'src/contexts/project/ui/index.ts' },
  }
  save('src/contexts/project/ui/index.ts', 'export function Page() { return null }')
  const missingLayout = generate(crossPage)
  assert.match(missingLayout.stderr, /缺少工作區 Layout/)
  save(
    'src/routes/_workspace.tsx',
    "import { createFileRoute, Outlet } from '@tanstack/react-router'\nexport const Route = createFileRoute('/_workspace')({component: Outlet})",
  )
  ok(generate(crossPage))
  const scopedPage = paths(crossPage).page!
  assert.equal(scopedPage, 'src/routes/_workspace/project-preview.tsx')
  assert.match(
    readFileSync(join(dir, scopedPage), 'utf8'),
    /createFileRoute\("\/_workspace\/project-preview"\)/,
  )
  assert.match(
    readFileSync(join(dir, paths({ ...crossPage, reuse: undefined }).page!), 'utf8'),
    /contexts\/project\/ui\/index\.ts/,
  )
  save('src/contexts/project/ui/private.ts', 'export function Page() { return null }')
  const privateReuse = generate({
    ...crossPage,
    operation: 'private-preview',
    page: '/private-preview',
    reuse: { ui: 'src/contexts/project/ui/private.ts' },
  })
  assert.notEqual(privateReuse.status, 0)
  assert.match(privateReuse.stderr, /無效的共用來源/)

  save(
    'src/routes/_workspace/work/$slug/index.tsx',
    "import { createFileRoute } from '@tanstack/react-router'\nexport const Route = createFileRoute('/_workspace/work/$slug/')({})",
  )
  const routeConflict = generate({
    ...query,
    operation: 'colliding-route',
    page: '/work/$resourceId',
  })
  assert.notEqual(routeConflict.status, 0)
  assert.match(routeConflict.stderr, /路由衝突/)
  assert.ok(!existsSync(join(dir, 'docs/features/help.colliding-route.json')))
  ok(
    generate(
      parseDecision({
        ...query,
        api: ['rpc'],
        searchParams: ['term'],
        staleTimeMs: 30000,
        operation: 'search',
        page: '/search',
      }),
    ),
  )
  const command = parseDecision({
    ...fixture,
    context: 'booking',
    operation: 'book',
    page: '/booking',
    richMenu: true,
    chat: { ...fixture.chat, format: 'flex' },
  })
  ok(generate({ ...command, chat: undefined }))
  const commandUI = readFileSync(join(dir, paths(command).ui!), 'utf8')
  const commandRoute = readFileSync(join(dir, paths(command).page!), 'utf8')
  assert.doesNotMatch(commandUI, /useRouter|router.invalidate/)
  assert.match(commandUI, /if \(result.status === 'ok'\).*await onSuccess\?\.\(\)/)
  assert.match(commandRoute, /onSuccess=\{\(\) => router.invalidate\(\)\}/)

  env.VITE_LIFF_ID = ''
  const preview = run('scripts/line/rich-menu.ts', 'preview')
  ok(preview)
  assert.equal(JSON.parse(preview.stdout).areas[0].action.uri, 'http://127.0.0.1:5173/booking')
  const detail = { ...query, operation: 'detail', page: '/resources/$resourceId' }
  ok(generate(parseDecision(detail)))
  assert.notEqual(
    generate(parseDecision({ ...detail, operation: 'duplicate-detail', page: '/resources/$other' }))
      .status,
    0,
  )
  for (const change of [
    { richMenu: true },
    { searchParams: ['resourceId'] },
    { page: '/resources/$idToken' },
  ])
    assert.throws(() => parseDecision({ ...detail, ...change }))
  ok(
    generate(
      parseDecision({
        ...query,
        actor: 'line-user',
        audience: 'actor',
        method: 'POST',
        page: '/records/$recordId',
        operation: 'private-detail',
        api: ['rpc'],
      }),
    ),
  )
  const privateEvent = parseDecision({
    ...fixture,
    operation: 'observe',
    page: undefined,
    richMenu: false,
    chat: {
      event: 'beacon',
      action: 'process-event',
      conversations: ['user'],
      delivery: 'reply',
      reply: '完成',
    },
  })
  ok(generate(privateEvent))
  save(
    paths(privateEvent).useCase!,
    `
export const calls: unknown[] = []
export function execute(actor?: unknown, input?: unknown, _port?: unknown) {
  calls.push({ actor, input })
  return { status: 'ok' }
}`,
  )
  const database = firestoreTest(t)
  const inbox = openInbox(database)
  const { calls } = await import(join(dir, paths(privateEvent).useCase!))
  const registration = (await import(join(dir, paths(privateEvent).chat!))).entry()
  const { registerVerifiedLineIdentity } = await import(join(dir, 'src/integrations/firebase/admin/identity.server.ts'))
  const previousChannel = process.env.LINE_LOGIN_CHANNEL_ID
  const channelId = 'generated-command-' + crypto.randomUUID()
  process.env.LINE_LOGIN_CHANNEL_ID = channelId
  t.after(() => {
    if (previousChannel === undefined) delete process.env.LINE_LOGIN_CHANNEL_ID
    else process.env.LINE_LOGIN_CHANNEL_ID = previousChannel
  })
  async function deliver(id: string) {
    const body = JSON.stringify({
      destination: 'channel',
      events: [
        {
          type: 'beacon',
          mode: 'active',
          source: { type: 'user', userId: mockSubject },
          webhookEventId: id,
          replyToken: id,
          beacon: { type: 'enter' },
        },
      ],
    })
    const request = new Request('http://localhost/webhook', {
      method: 'POST',
      body,
      headers: {
        'x-line-signature': createHmac('sha256', 'fixture').update(body).digest('base64'),
      },
    })
    assert.equal(
      (await receive(request, 'fixture', [registration], (batch) => inbox.accept(batch))).status,
      200,
    )
    return processCommand(inbox, [registration])
  }
  assert.equal(await deliver('before-login'), true)
  assert.equal(calls.length, 0)
  assert.equal(await inbox.claim(), undefined)
  const jobId = createHash('sha256').update(JSON.stringify(['channel', 'before-login'])).digest('hex')
  assert.equal((await database.doc('lineJobs/' + jobId).get()).get('state'), 'authentication-required')
  const principalId = await registerVerifiedLineIdentity(channelId, mockSubject)
  assert.ok(principalId && principalId !== mockSubject)
  assert.equal(await deliver('before-login'), false)
  assert.equal(await deliver('after-login'), true)
  assert.deepEqual(calls, [
    {
      actor: { subject: principalId },
      input: {
        destination: 'channel',
        eventId: 'after-login',
        type: 'beacon',
        conversation: 'user',
        lineSourceId: mockSubject,
        detail: { type: 'enter' },
      },
    },
  ])
  assert.deepEqual((await inbox.claim())?.message, { type: 'text', text: '完成' })
  const editable = join(dir, paths(command).useCase!)
  const original = readFileSync(editable, 'utf8') + '\n// domain changes\n'
  writeFileSync(editable, original)
  const json = 'docs/features/booking.book.json'
  assert.ok(!existsSync(join(dir, paths(command).chat!)))
  save(
    json,
    JSON.stringify({
      ...command,
      reuse: { port: 'src/contexts/booking/application/ports/out/missing.ts' },
    }),
  )
  assert.notEqual(run('scripts/generate/sync-feature.ts', 'booking.book').status, 0)
  assert.ok(!existsSync(join(dir, paths(command).chat!)))
  save(json, JSON.stringify({ ...command, chat: { ...command.chat, text: '新的報名入口' } }))
  ok(run('scripts/generate/sync-feature.ts', 'booking.book'))
  assert.equal(readFileSync(editable, 'utf8'), original)
  assert.match(readFileSync(join(dir, paths(command).chat!), 'utf8'), /新的報名入口/)
  assert.match(
    readFileSync(join(dir, paths(command).composition!), 'utf8'),
    /export async function privatePostback/,
  )
  const queryPlan = 'docs/features/help.lookup.json'
  save(queryPlan, JSON.stringify({ ...query, searchParams: ['term'] }))
  ok(run('scripts/generate/sync-feature.ts', 'help.lookup'))
  save(
    paths(query).useCase!,
    'export function execute(_actor?: unknown, input?: unknown) { return { status: JSON.stringify(input) } }',
  )
  const handler = (await import(join(dir, paths(query).httpHandler!))).GET
  Object.defineProperty(globalThis, '__LINE_LOCAL_MOCK__', { value: true, configurable: true })
  try {
    const response = await handler({
      request: new Request('http://localhost/api/help/lookup?term=needle&extra=ignored'),
    })
    assert.deepEqual(await response.json(), { status: JSON.stringify({ term: 'needle' }) })
  } finally {
    Reflect.deleteProperty(globalThis, '__LINE_LOCAL_MOCK__')
  }
  const inputModule = join(dir, paths(query).contractInput!)
  const checked = await import(inputModule)
  assert.deepEqual(checked.parse({ term: 'needle', extra: true }), { term: 'needle' })
  const discovery = await import('../../src/integrations/line/messaging/events/registrations.ts')
  assert.equal(discovery.registeredEntries([generated], '', false).length, 0)
  assert.equal(discovery.registeredEntries([generated], '', true).length, 1)
  const oldParser =
    'import { publicSearch } from ' +
    JSON.stringify('../../../../integrations/http/operation.ts') +
    '\nexport const parse = (input: unknown) => publicSearch(input, ["term"])\n'
  save(paths(query).input!, oldParser)
  const querySource = paths(query).useCase!
  const before = readFileSync(join(dir, querySource), 'utf8')
  save(queryPlan, JSON.stringify({ ...query, method: 'POST', actor: 'line-user' }))
  ok(run('scripts/generate/sync-feature.ts', 'help.lookup'))
  assert.equal(readFileSync(join(dir, paths(query).input!), 'utf8'), oldParser)
  assert.match(
    readFileSync(join(dir, paths(query).httpHandler!), 'utf8'),
    /withPrincipal\(request, data, perform\)/,
  )
  save(queryPlan, JSON.stringify(query))
  ok(run('scripts/generate/sync-feature.ts', 'help.lookup'))
  save(paths(query).input!, 'export function parse(_input: unknown) { return {} }\n')
  assert.equal(readFileSync(join(dir, querySource), 'utf8'), before)
  const existing = paths(query).useCase!
  const second = parseDecision({
    ...query,
    operation: 'another-lookup',
    page: '/another-lookup',
    tests: false,
    reuse: { useCase: existing },
  })
  const originalUseCase = readFileSync(join(dir, existing), 'utf8')
  ok(generate({ ...second, tests: true }))
  const secondTest = join(dir, 'src/contexts/help/tests/application/another-lookup.test.ts')
  assert.match(readFileSync(secondTest, 'utf8'), /test.todo/)
  assert.doesNotMatch(readFileSync(secondTest, 'utf8'), /execute\(/)
  assert.equal(readFileSync(join(dir, existing), 'utf8'), originalUseCase)
  assert.match(
    readFileSync(join(dir, paths({ ...second, reuse: undefined }).httpHandler!), 'utf8'),
    /application\/queries\/lookup\.ts/,
  )

  const wrongExport = 'src/contexts/help/application/queries/wrong-export.ts'
  save(wrongExport, 'export const value = 0')
  const invalidReuse = {
    ...second,
    operation: 'invalid-reuse',
    page: '/invalid-reuse',
    reuse: { useCase: wrongExport },
  }
  const missingExport = generate(invalidReuse)
  assert.notEqual(missingExport.status, 0)
  assert.match(missingExport.stderr, /公開匯出 execute/)
  assert.ok(!existsSync(join(dir, 'docs/features/help.invalid-reuse.json')))
  assert.ok(!existsSync(join(dir, paths({ ...invalidReuse, reuse: undefined }).page!)))

  const incompatible = generate({
    ...second,
    operation: 'incompatible',
    page: '/incompatible',
    actor: 'line-user',
    audience: 'actor',
    method: 'POST',
  })
  assert.notEqual(incompatible.status, 0)
  assert.match(incompatible.stderr, /重用契約不符/)
  assert.ok(!existsSync(join(dir, 'docs/features/help.incompatible.json')))
  // A contract change would remove the chat entrance. Check retained code before making that change.
  const retained = readFileSync(editable, 'utf8')
  save(json, JSON.stringify({ ...command, chat: undefined }))
  writeFileSync(editable, retained + "\nimport '../../adapters/out/book.server.ts'\n")
  const invalidDependency = run('scripts/generate/sync-feature.ts', 'booking.book')
  assert.notEqual(invalidDependency.status, 0)
  assert.match(invalidDependency.stderr, /booking\/application\/commands\/book\.ts → \.\.\/\.\.\/adapters\/out\/book\.server\.ts/)
  assert.ok(existsSync(join(dir, paths(command).chat!)))
  writeFileSync(editable, retained)
  const chatOnly = { ...command, chat: undefined }
  save(json, JSON.stringify(chatOnly))
  ok(run('scripts/generate/sync-feature.ts', 'booking.book'))
  assert.ok(!existsSync(join(dir, paths(command).chat!)))
  ok(run('scripts/verify/architecture.ts'))
  ok(run('node_modules/vite/bin/vite.js', 'build', '--mode', 'line-mock'))
  // A build using the dev mode name must still exclude both halves of the mock.
  for (const file of readdirSync(join(dir, 'dist'), { recursive: true }) as string[]) {
    if (file.endsWith('.js'))
      assert.doesNotMatch(
        readFileSync(join(dir, 'dist', file), 'utf8'),
        /local-liff-test-token|local-webhook-test-secret|LiffMockPlugin/,
      )
  }
  save(
    'verify-built.mjs',
    `
    import assert from 'node:assert/strict'
    import server from './dist/server/server.js'
    let verified = false
    process.env.LINE_LOGIN_CHANNEL_ID = 'fixture-channel'
    globalThis.fetch = async url => {
      assert.equal(String(url), 'https://api.line.me/oauth2/v2.1/verify')
      verified = true
      return new Response(null, { status: 400 })
    }
    const result = await server.fetch(new Request('https://app.test/api/booking/book', {
      method: 'POST', headers: { 'content-type':'application/json' },
      body: JSON.stringify({ idToken:'local-liff-test-token' })
    }))
    const hidden = await server.fetch(new Request('https://app.test/api/help/lookup'))
    assert.equal(hidden.status, 404)
    assert.equal(result.status, 401)
    assert.equal(verified, false)
  `,
  )
  ok(run(join(dir, 'verify-built.mjs')))
  ok(run('node_modules/typescript/bin/tsc', '--noEmit'))
})

test('純展示依契約選擇呈現構件，不引入寫入或持久化責任', () => {
  const view = parseDecision({
    context: 'example',
    operation: 'show',
    kind: 'view',
    title: '展示',
    actor: 'anonymous',
    audience: 'public',
    resource: '內容',
    permission: '公開',
    fallback: '略過',
    domain: false,
    dependency: 'none',
    api: [],
    ui: true,
    tests: false,
    richMenu: false,
  })
  assert.deepEqual(plannedComponents(view), [])
  const select = (kind: string) =>
    plannedComponents({ ...view, components: [{ kind, name: 'example-content' }] })
  assert.equal(select('presenter').length, 1)
  for (const kind of ['command', 'persistence', 'saga', 'clock'])
    assert.throws(() => select(kind), /靜態展示不可選取業務構件/)
})

test('既有文件查詢可透過正式入口增量重用整條伺服器用例', (t) => {
  const original = readCatalog().find(
    (d) => d.context === 'repository' && d.operation === 'read-documents',
  )
  assert.ok(original)
  const owned = paths(original)
  const reuse = Object.fromEntries(
    ['useCase', 'input', 'port', 'adapter', 'composition'].map((role) => [
      role,
      owned[role as keyof typeof owned],
    ]),
  )
  const dir = mkdtempSync(join(tmpdir(), 'repository-query-plan-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'decision.json')
  writeFileSync(
    file,
    JSON.stringify({
      ...original,
      operation: 'inspect-document-history',
      productionEnabled: false,
      reuse,
    }),
  )
  const result = spawnSync(process.execPath, ['scripts/generate/feature.ts', '--plan', file], {
    encoding: 'utf8',
  })
  assert.equal(result.status, 0, result.stderr)
  const plan = JSON.parse(result.stdout)
  assert.deepEqual(new Set(plan.reuse), new Set(Object.values(reuse)))
  assert.ok(
    plan.create.some((path: string) => path.endsWith('inspect-document-history.functions.ts')),
  )
  assert.ok(
    plan.create.every((path: string) => !Object.values(reuse).includes(path) && !existsSync(path)),
  )
})
