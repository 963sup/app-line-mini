import { pageRouteId } from './feature-routes.ts'
import { useCaseSource } from './use-case-template.ts'
import { dirname, relative } from 'node:path'
import {
  endpoint,
  key,
  paths,
  plannedComponents,
  resourceParams,
  type Decision,
  type Role,
} from './feature-plan.ts'

// Only native route and event registrations are reproducible glue. Business files are editable.
export const registrations: Role[] = [
  'contractInput',
  'page',
  'query',
  'queryOptions',
  'http',
  'httpHandler',
  'rpc',
  'chat',
  'bot',
  'liff',
  'service',
  'queue',
  'liffAdmin',
  'channelToken',
]
export function renderFeature(d: Decision) {
  const p = paths(d)
  const files = new Map<string, string>()
  function src(role: Role, ...lines: string[]) {
    if (p[role] && !d.reuse?.[role])
      files.set(
        p[role]!,
        (registrations.includes(role) ? ['// feature:new registration ' + key(d), ...lines] : lines)
          .filter((line) => line !== '')
          .join('\n') + '\n',
      )
  }
  function imp(role: Role, names: string, target: Role | string) {
    if (!p[role]) return ''
    const file = p[target as Role] ?? target
    const path = relative(dirname(p[role]!), file)
    return (
      'import { ' + names + ' } from ' + JSON.stringify(path.startsWith('.') ? path : './' + path)
    )
  }
  if (d.line?.queue) {
    src(
      'queue',
      "import type { LineBotClient } from '@line/bot-sdk'",
      imp('queue', 'enqueueDelivery', 'src/integrations/line/messaging/delivery/enqueue.server.ts'),
      ...d.line.queue.flatMap((method) => [
        'export function ' +
          method +
          '(retryKey: string, request: Parameters<LineBotClient[' +
          JSON.stringify(method) +
          ']>[0]) {',
        '  return enqueueDelivery(retryKey, { method: ' + JSON.stringify(method) + ', request })',
        '}',
      ]),
    )
  }
  for (const role of ['bot', 'service', 'liff', 'liffAdmin', 'channelToken'] as const) {
    const selected = d.line?.[role]
    if (!selected) continue
    const browser = role === 'liff'
    const factory = {
      bot: 'botClient',
      service: 'notifier',
      liff: 'miniAppSdk',
      liffAdmin: 'liffAdminClient',
      channelToken: 'channelTokenClient',
    }[role]
    const gestures: string[] = browser
      ? selected.filter((name) => name === 'sendToChat' || name === 'shareMessages')
      : []
    src(
      role,
      gestures.length
        ? imp(role, gestures.join(', '), 'src/integrations/line/mini-app/capabilities.ts')
        : '',
      imp(
        role,
        factory,
        browser ? 'src/composition/mini-app-access.ts' : 'src/integrations/line/api.server.ts',
      ),
      'export async function capabilities() {',
      '  const sdk = await ' + factory + '()',
      browser ? '  if (!sdk) return undefined' : '',
      '  return {',
      ...selected.map((method) => {
        if (gestures.includes(method)) return '    ' + method + ': ' + method + '.bind(null, sdk),'
        const owner = method.includes('.') ? 'sdk.' + method.split('.')[0] : 'sdk'
        return '    ' + JSON.stringify(method) + ': sdk.' + method + '.bind(' + owner + '),'
      }),
      '  }',
      '}',
    )
  }
  const method = d.method ?? 'POST'
  const privateApi = d.actor === 'line-user'
  src('domain', 'export function permitted(_actor: unknown): boolean { return false }')
  src('port', 'export type Port = (input: unknown) => Promise<void>')
  src(
    'adapter',
    imp('adapter', 'type Port', 'port'),
    "export const store: Port = async () => { throw new Error('操作仍在提案階段') }",
  )
  if (d.kind !== 'view') {
    const imports = [
      p.domain && imp('useCase', 'permitted', 'domain'),
      p.port && imp('useCase', 'type Port', 'port'),
    ]
      .filter(Boolean)
      .join('\n')
    src('useCase', useCaseSource(imports, Boolean(p.port), Boolean(p.domain)))
  }
  const params = resourceParams(d.page)
  const dynamic = params.length > 0
  const searchKeys = JSON.stringify(d.searchParams)
  src(
    'input',
    "export function parse(input: unknown) { if (!input || typeof input !== 'object') throw new Error('invalid'); return {} }",
  )
  if (!dynamic && !d.searchParams) {
    src('contractInput', imp('contractInput', 'parse', 'input'), 'export { parse }')
  } else
    src(
      'contractInput',
      imp('contractInput', 'parse as parseBusinessFields', 'input'),
      dynamic ? imp('contractInput', 'resourceFields', 'src/integrations/http/operation.ts') : '',
      d.searchParams
        ? imp('contractInput', 'publicSearch', 'src/integrations/http/operation.ts')
        : '',
      'export function parse(input: unknown) {',
      '  return { ...parseBusinessFields(input),',
      dynamic ? '    ...resourceFields(input, ' + JSON.stringify(params) + '),' : '',
      d.searchParams ? '    ...publicSearch(input, ' + searchKeys + '),' : '',
      '  }',
      '}',
    )
  src(
    'composition',
    imp('composition', 'execute', 'useCase'),
    p.adapter ? imp('composition', 'store', 'adapter') : '',
    'export async function perform(actor: { subject: string } | undefined, input: Parameters<typeof execute>[1]) {',
    '  return execute(actor, input' + (p.adapter ? ', store' : '') + ')',
    '}',
  )
  const business = p.composition ? 'composition' : 'useCase'
  const binding = p.composition ? 'perform' : 'execute as perform'
  const dispatch = (request: string) =>
    privateApi ? 'withPrincipal(' + request + ', data, perform)' : 'perform(undefined, data)'
  const authImport = (role: Role) =>
    privateApi ? imp(role, 'withPrincipal', 'src/composition/auth.server.ts') : ''
  src(
    'rpc',
    "import { createServerFn } from '@tanstack/react-start'",
    privateApi ? "import { getRequest } from '@tanstack/react-start/server'" : '',
    imp(
      'rpc',
      d.productionEnabled ? 'operationResponse' : 'operationResponse, previewOperation',
      'src/integrations/http/server-function-middleware.ts',
    ),
    imp('rpc', 'parse', 'contractInput'),
    imp('rpc', binding, business),
    authImport('rpc'),
    'export const run = createServerFn({ method: ' + JSON.stringify(method) + ' })',
    d.productionEnabled
      ? '  .middleware([operationResponse])'
      : '  .middleware([operationResponse, previewOperation])',
    '  .validator((data: unknown) => parse(data))',
    '  .handler(async ({ data }) => ' + dispatch('getRequest()') + ')',
  )
  src(
    'httpHandler',
    imp('httpHandler', 'jsonEndpoint', 'src/integrations/http/operation.ts'),
    imp('httpHandler', 'parse', 'contractInput'),
    imp('httpHandler', binding, business),
    authImport('httpHandler'),
    'export function ' + method + '({ request }: { request: Request }) {',
    d.productionEnabled
      ? ''
      : '  if (!__LINE_LOCAL_MOCK__) return new Response(null, { status: 404 })',
    '  return jsonEndpoint(request, parse, data => ' +
      dispatch('request') +
      (d.httpErrors ? ', ' + JSON.stringify(d.httpErrors) : '') +
      ')',
    '}',
  )
  src(
    'http',
    "import { createFileRoute } from '@tanstack/react-router'",
    imp('http', method, 'httpHandler'),
    'export const Route = createFileRoute(' + JSON.stringify(endpoint(d)) + ')({',
    '  server: { handlers: { ' + method + ' } },',
    '})',
  )
  const queryLoader = Boolean(d.page && d.kind === 'query' && p.input)
  const form = Boolean(d.ui && p.input && !queryLoader)
  const commandForm = form && d.kind === 'command'
  const workspaceActor = Boolean(d.pageLayout && privateApi)
  const sessionReader = workspaceActor ? 'readPlatformSession' : 'miniAppSession'
  const routeSession = Boolean(d.page && privateApi && (!workspaceActor || queryLoader))
  const data = dynamic
    ? '{ ' + (d.searchParams ? '...deps, ' : '') + '...params }'
    : d.searchParams
      ? 'deps'
      : '{}'
  const embeddedCommand = commandForm && !d.page
  const cachedQuery = Boolean(p.query)
  const invoke = (input: string) =>
    p.rpc
      ? (form ? 'submitRpc' : 'run') + '({ data: ' + input + ' })'
      : 'requestStatus(' +
        JSON.stringify(endpoint(d)) +
        ', ' +
        JSON.stringify(method) +
        ', ' +
        input +
        ')'
  const call = invoke(embeddedCommand ? 'input' : form ? '{}' : data)
  const transport = (role: Role) =>
    p.rpc
      ? imp(role, 'run', 'rpc')
      : imp(role, 'requestStatus', 'src/integrations/http/operation.ts')
  const title = '<h1>{' + JSON.stringify(d.title) + '}</h1>'
  if (d.ui) {
    const standaloneAccess = privateApi && !d.page
    const control = form
      ? '<form action={action}><Button type="submit" disabled={pending}>' +
        (commandForm ? '確認送出' : '查詢') +
        '</Button><p role="status">{status}</p></form>'
      : ''
    const content = standaloneAccess
      ? '<MiniAppAccess>{' + (form ? '() => ' + control : '() => null') + '}</MiniAppAccess>'
      : control
    const fields = [
      embeddedCommand ? 'input: ReturnType<typeof parse>' : '',
      commandForm ? 'onSuccess?: () => void | Promise<void>' : '',
    ]
      .filter(Boolean)
      .join('; ')
    const props = embeddedCommand ? '{ input, onSuccess }' : '{ onSuccess }'
    src(
      'ui',
      form && p.rpc ? "import { useServerFn } from '@tanstack/react-start'" : '',
      form ? transport('ui') : '',
      form ? "import { useActionState } from 'react'" : '',
      form ? imp('ui', 'Button', 'src/shadcn/components/ui/button.tsx') : '',
      standaloneAccess ? imp('ui', 'MiniAppAccess', 'src/contexts/iam/ui/index.ts') : '',
      embeddedCommand ? imp('ui', 'type parse', 'contractInput') : '',
      fields
        ? 'export function Page(' +
            props +
            ': { ' +
            fields +
            ' }' +
            (embeddedCommand ? '' : ' = {}') +
            ') {'
        : 'export function Page() {',
      form && p.rpc ? '  const submitRpc = useServerFn(run)' : '',
      form ? '  const [status, action, pending] = useActionState(async () => {' : '',
      form ? '    let result' : '',
      form ? '    try { result = await ' + call + " } catch (error) { return String(error) }" : '',
      commandForm ? "    if (result.status === 'ok') { try { await onSuccess?.() } catch (error) { return '操作已完成。' + String(error) } }" : '',
      form ? "    return result.status" : '',
      form ? "  }, '')" : '',
      '  return ' + (content ? '<>' + title + content + '</>' : title),
      '}',
    )
  }
  if (cachedQuery) {
    src(
      'queryOptions',
      "import { queryOptions } from '@tanstack/react-query'",
      transport('queryOptions'),
      'export function operationQueryKey(input: Record<string, string>) { return [' +
        JSON.stringify(key(d)) +
        ', input] as const }',
      'export function operationQueryOptions(input: Record<string, string>) {',
      '  return queryOptions({ queryKey: operationQueryKey(input), staleTime: ' +
        (d.staleTimeMs ?? 0) +
        ', queryFn: () => ' +
        invoke('input') +
        ' })',
      '}',
    )
    src(
      'query',
      "import { type QueryClient, useSuspenseQuery } from '@tanstack/react-query'",
      imp('query', 'operationQueryOptions', 'queryOptions'),
      imp('query', 'Page', 'ui'),
      'export { operationQueryOptions }',
      'export function QueryPage({ input, client }: { input: Record<string, string>; client: QueryClient }) {',
      '  const options = operationQueryOptions(input)',
      '  const { data: result } = useSuspenseQuery(options, client)',
      '  const Content: React.ComponentType<{ result: typeof result; onRefresh?: () => Promise<void> }> = Page',
      '  return <><Content result={result} onRefresh={() => client.invalidateQueries({ queryKey: options.queryKey, exact: true })} /><p role="status">{result.status}</p></>',
      '}',
    )
  }
  const routeInputs = [...(dynamic ? ['params'] : []), ...(d.searchParams ? ['deps'] : [])]
  const cacheArgs = [...routeInputs, 'context'].join(', ')
  const pageBody = [
    d.productionEnabled
      ? ''
      : '  beforeLoad: () => { if (!__LINE_LOCAL_MOCK__) throw notFound() },',
    routeSession ? '  preload: false, gcTime: 0,' : '',
    !cachedQuery && d.staleTimeMs !== undefined ? '  staleTime: ' + d.staleTimeMs + ',' : '',
    d.searchParams ? '  validateSearch: input => publicSearch(input, ' + searchKeys + '),' : '',
    d.searchParams ? '  loaderDeps: ({ search }) => publicSearch(search, ' + searchKeys + '),' : '',
    routeSession && !queryLoader
      ? "  loader: async () => { const { state, ...session } = await miniAppSession(); return state === 'error' && 'message' in session ? { state, message: session.message } : { state } },"
      : '',
    routeSession && queryLoader
      ? '  loader: async ' + (dynamic ? '({ params })' : '()') + ' => {'
      : '',
    routeSession && queryLoader ? '    const session = await ' + sessionReader + '()' : '',
    routeSession && queryLoader
      ? "    if (session.state !== 'authenticated') return 'message' in session ? { state: session.state, message: session.message } : { state: session.state }"
      : '',
    routeSession && queryLoader
      ? '    return { state: session.state, ' +
        (workspaceActor ? 'subject: session.account.id, ' : '') +
        'result: await ' +
        call +
        ' }'
      : '',
    routeSession && queryLoader ? '  },' : '',
    cachedQuery ? '  preloadStaleTime: 0, gcTime: 0,' : '',
    cachedQuery
      ? '  loader: async ({ ' +
        cacheArgs +
        ' }) => { await context.queryClient!.ensureQueryData(operationQueryOptions(' +
        data +
        ')) },'
      : '',
    !cachedQuery && !routeSession && queryLoader
      ? '  loader: ' +
        (dynamic
          ? d.searchParams
            ? '({ params, deps })'
            : '({ params })'
          : d.searchParams
            ? '({ deps })'
            : '()') +
        ' => ' +
        call +
        ','
      : '',
    '  component: FeatureRoute,',
  ]
  const screen = routeSession || queryLoader || commandForm
  src(
    'page',
    'import { createFileRoute, Outlet, useChildMatches' +
      (d.productionEnabled ? '' : ', notFound') +
      (commandForm || (queryLoader && !cachedQuery) ? ', useRouter' : '') +
      " } from '@tanstack/react-router'",
    cachedQuery
      ? imp('page', 'operationQueryOptions, QueryPage', 'query')
      : imp('page', 'Page', 'ui'),
    queryLoader && !cachedQuery ? transport('page') : '',
    d.searchParams ? imp('page', 'publicSearch', 'src/integrations/http/operation.ts') : '',
    workspaceActor
      ? imp('page', 'useWorkspace', 'src/routes/_workspace/-workspace-context.ts')
      : '',
    routeSession ? imp('page', sessionReader, 'src/composition/mini-app-access.ts') : '',
    routeSession && !d.pageLayout
      ? imp('page', 'SessionNotice', 'src/contexts/iam/ui/index.ts')
      : '',
    'export const Route = createFileRoute(' + JSON.stringify(pageRouteId(d)) + ')({',
    ...pageBody,
    '})',
    'function FeatureRoute() {',
    '  const hasChild = useChildMatches({ select: matches => matches.length > 0 })',
    workspaceActor ? '  const workspace = useWorkspace()' : '',
    workspaceActor && queryLoader ? '  const loaded = Route.useLoaderData()' : '',
    workspaceActor
      ? '  if (!workspace' +
          (queryLoader
            ? " || loaded.state !== 'authenticated' || loaded.subject !== workspace.account.id"
            : '') +
          ') return null'
      : '',
    '  return hasChild ? <Outlet /> : <' + (screen ? 'Screen' : 'Page') + ' />',
    '}',
    screen ? 'function Screen() {' : '',
    commandForm || (queryLoader && !cachedQuery) ? '  const router = useRouter()' : '',
    cachedQuery ? '  const { queryClient } = Route.useRouteContext()' : '',
    cachedQuery && dynamic ? '  const params = Route.useParams()' : '',
    cachedQuery && d.searchParams ? '  const deps = Route.useLoaderDeps()' : '',
    !cachedQuery && (routeSession || queryLoader) ? '  const data = Route.useLoaderData()' : '',
    routeSession && !d.pageLayout
      ? "  if (data.state === 'error') return <p role='alert'>{'message' in data && data.message}</p>"
      : '',
    routeSession
      ? "  if (data.state !== 'authenticated') return " +
          (d.pageLayout ? 'null' : '<SessionNotice state={data.state} />')
      : '',
    queryLoader && !cachedQuery
      ? '  const result = ' + (routeSession ? 'data.result' : 'data')
      : '',
    (queryLoader && !cachedQuery) || commandForm
      ? '  const Content: React.ComponentType<' +
          (commandForm
            ? '{ onSuccess?: () => void | Promise<void> }'
            : '{ result: typeof result; onRefresh?: () => Promise<void> }') +
          '> = Page'
      : '',
    cachedQuery
      ? '  return <QueryPage client={queryClient!} input={' + data + '} />'
      : queryLoader
        ? '  return <><Content result={result} onRefresh={() => router.invalidate()} /><p role="status">{result.status}</p></>'
        : commandForm
          ? '  return <Content onSuccess={() => router.invalidate()} />'
          : screen
            ? '  return <Page />'
            : '',
    screen ? '}' : '',
  )
  const publication = 'export const productionEnabled = ' + (d.productionEnabled === true)
  if (d.chat?.action === 'process-event') {
    src(
      'chat',
      imp('chat', 'type ChatEntry', 'src/integrations/line/messaging/events/events.ts'),
      privateApi ? imp('chat', 'principalForLineAccount', 'src/composition/auth.server.ts') : '',
      imp('chat', 'perform', 'composition'),
      publication,
      'export function entry(): ChatEntry {',
      '  return {',
      '    operation: ' + JSON.stringify(key(d)) + ', event: ' + JSON.stringify(d.chat.event) + ',',
      d.chat.messageType ? '    messageType: ' + JSON.stringify(d.chat.messageType) + ',' : '',
      '    conversations: ' +
        JSON.stringify(d.chat.conversations) +
        ', requiresSubject: ' +
        privateApi +
        ',',
      '    publicReply: ' + JSON.stringify(d.chat.reply ?? '') + ',',
      d.chat.delivery ? '    delivery: ' + JSON.stringify(d.chat.delivery) + ',' : '',
      privateApi
        ? '    async onEvent({ subject, sourceId, ...event }) {'
        : '    async onEvent(context) {',
      privateApi ? '      const actor = subject && await principalForLineAccount(subject)' : '',
      privateApi ? "      if (!actor) return 'authentication-required'" : '',
      privateApi
        ? '      await perform(actor, { ...event, lineSourceId: sourceId })'
        : '      await perform(undefined, context)',
      "      return 'processed'",
      '    },',
      '  }',
      '}',
    )
  } else if (d.chat) {
    const page = d.chat.action === 'reply' ? undefined : d.page
    src(
      'chat',
      imp('chat', 'type ChatEntry', 'src/integrations/line/messaging/events/events.ts'),
      d.chat.format === 'flex'
        ? imp('chat', 'summaryBubble', 'src/integrations/line/messaging/messages/flex/bubble.ts')
        : '',
      d.chat.action === 'private-command'
        ? imp('chat', 'principalForLineAccount', 'src/composition/auth.server.ts')
        : '',
      d.chat.action === 'private-command' ? imp('chat', 'privatePostback', 'composition') : '',
      publication,
      'export function entry(base: string): ChatEntry {',
      d.chat.message
        ? ''
        : '  const summary = ' +
            (page ? 'base ? ' : '') +
            JSON.stringify(d.chat.reply ?? (page ? d.title + '：' : d.fallback)) +
            (page
              ? ' + base' +
                (page === '/' ? '' : ' + ' + JSON.stringify(page)) +
                ' : ' +
                JSON.stringify(d.fallback)
              : ''),
      '  return {',
      d.chat.event
        ? '    event: ' + JSON.stringify(d.chat.event) + ','
        : '    text: ' +
            JSON.stringify(d.chat.text) +
            ', postback: ' +
            JSON.stringify(d.chat.postback) +
            ',',
      d.chat.action === 'private-command' ? '    operation: ' + JSON.stringify(key(d)) + ',' : '',
      d.chat.delivery ? '    delivery: ' + JSON.stringify(d.chat.delivery) + ',' : '',
      d.chat.messageType ? '    messageType: ' + JSON.stringify(d.chat.messageType) + ',' : '',
      '    conversations: ' + JSON.stringify(d.chat.conversations) + ',',
      d.chat.message
        ? '    publicReply: ' + JSON.stringify(d.chat.message) + ','
        : d.chat.format === 'flex'
          ? '    publicReply: summaryBubble(summary' +
            (page ? ', base ? base + ' + JSON.stringify(page) + ' : undefined' : '') +
            '),'
          : '    publicReply: summary,',
      ...(d.chat.action === 'private-command'
        ? [
            '    async privatePostback(accountId, { subject: _lineUserId, sourceId, ...event }) {',
            '      const actor = await principalForLineAccount(accountId)',
            "      if (!actor) return '請先登入 MINI App'",
            '      const input = { ...event, lineSourceId: sourceId }',
            '      return privatePostback(actor.subject, input)',
            '    },',
          ]
        : []),
      '  }',
      '}',
    )
    if (d.chat.action === 'private-command' && !d.reuse?.composition) {
      const path = p.composition!
      files.set(
        path,
        files.get(path) +
          "export async function privatePostback(subject: string, context?: { eventId: string; destination: string }) {\n  await perform({ subject }, context ?? {})\n  return '請在私人頁面確認結果'\n}\n",
      )
    }
  }
  // A second entrance shares a real use case, whose inputs and effects belong to its owner.
  const proposalTest = p.useCase && !d.reuse?.useCase
  src(
    'test',
    "import test from 'node:test'",
    proposalTest ? "import assert from 'node:assert/strict'" : '',
    proposalTest ? imp('test', 'execute', 'useCase') : '',
    proposalTest
      ? "test('提案尚未開放執行', () => { assert.throws(() => execute(undefined, {}" +
          (p.port ? ", () => assert.fail('提案不得呼叫輸出埠')" : '') +
          '), /提案階段/) })'
      : d.reuse?.useCase
        ? "test.todo('從新增入口驗證共用用例的授權、輸入及可觀察結果')"
        : "test.todo('驗收畫面的操作與受眾')",
  )
  for (const { path, source, reuse } of plannedComponents(d)) {
    if (reuse) continue
    if (Object.values(p).includes(path) || files.has(path))
      throw new Error(key(d) + ' 構件路徑衝突：' + path)
    files.set(path, source)
  }
  return files
}
