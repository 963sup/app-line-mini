import { endpoint, featureRoutes } from './feature-routes.ts'
import { componentDecision } from './components/catalog.ts'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, normalize } from 'node:path'
import type { messagingApi } from '@line/bot-sdk'
import type { ChatEntry } from '../../src/integrations/line/messaging/events/events.ts'
import { assertPrivateContractOwnership } from './components/public-contract.ts'
import { validateStaticMessage } from './validate-static-message.ts'
import { checkReusableComponents } from './components/reuse.ts'
import { assertSafeTarget, planComponent } from './components/plan.ts'
import { renderBoundAdapter } from './components/binding.ts'
import Ajv from 'ajv'
import schema from './feature.schema.json' with { type: 'json' }

export type Role =
  | 'domain'
  | 'useCase'
  | 'port'
  | 'adapter'
  | 'composition'
  | 'input'
  | 'contractInput'
  | 'rpc'
  | 'http'
  | 'httpHandler'
  | 'bot'
  | 'liff'
  | 'service'
  | 'queue'
  | 'liffAdmin'
  | 'channelToken'
  | 'chat'
  | 'page'
  | 'ui'
  | 'query'
  | 'queryOptions'
  | 'test'
export interface Decision {
  context: string
  operation: string
  title: string
  kind: 'query' | 'command' | 'view'
  actor: 'anonymous' | 'line-user'
  resource: string
  permission: string
  audience: 'public' | 'actor'
  httpErrors?: Record<string, number>
  components?: ComponentSelection[]
  tanstack?: string[]
  productionEnabled?: boolean
  staleTimeMs?: number
  searchParams?: string[]
  fallback: string
  idempotency?: { strategy: 'natural-key' | 'intent-key'; fields: string[]; meaning: string }
  domain: boolean
  dependency: 'none' | 'port' | 'adapter'
  api: ('rpc' | 'http')[]
  method?: 'GET' | 'POST'
  pageLayout?: 'workspace'
  page?: string
  ui: boolean
  richMenu: boolean
  tests: boolean
  line?: Partial<
    Record<'bot' | 'liff' | 'service' | 'queue' | 'liffAdmin' | 'channelToken', string[]>
  >
  chat?: {
    delivery?: 'reply' | 'push' | 'none'
    messageType?: ChatEntry['messageType']
    event?: ChatEntry['event']
    text?: string
    postback?: string
    conversations: ('user' | 'group' | 'room')[]
    action: 'process-event' | 'open-page' | 'private-command' | 'reply'
    reply?: string
    message?: messagingApi.Message
    format?: 'text' | 'flex'
  }
  reuse?: Partial<Record<Role, string>>
}

const validate = new Ajv({ allErrors: true }).compile<Decision>(schema)
export const operationDir = 'docs/features'
export const key = (d: Decision) => d.context + '.' + d.operation
export { endpoint } from './feature-routes.ts'

export function resourceParams(page?: string) {
  return (page ?? '')
    .split('/')
    .filter((part) => part.startsWith('$'))
    .map((part) => part.slice(1))
}

export function parseDecision(value: unknown): Decision {
  assert.ok(validate(value), JSON.stringify(validate.errors))
  const d = value
  plannedComponents(d)
  if (d.chat?.message) validateStaticMessage(d.chat.message)
  if (d.pageLayout) {
    assert.ok(d.page, '工作區 Layout 需要頁面')
    assert.ok(!d.searchParams?.some(key => key === 'workspace' || key === 'team'), '工作區選取參數由父路由維護')
  }
  const params = resourceParams(d.page)
  if (d.tanstack) {
    assert.ok(d.ui, 'TanStack UI 能力需要 UI')
    if (d.tanstack.includes('react-query'))
      assert.ok(
        d.kind === 'query' && d.page && d.api.length && d.actor === 'anonymous',
        '產生共享 Query 快取需要公開 Query 頁面與 API',
      )
    assert.ok(
      !(d.tanstack.includes('react-query') && d.tanstack.includes('react-db')),
      '選擇單一遠端資料快取',
    )
  }
  if (d.httpErrors) assert.ok(d.api.includes('http'), 'HTTP 錯誤映射需要 HTTP 入口')
  if (params.length) {
    assert.ok(
      d.kind === 'query' && d.api.length && !d.richMenu && (!d.chat || d.chat.action === 'reply'),
      '動態資源頁需要 Query API，固定選單與聊天連結需要具體網址',
    )
    assert.ok(
      new Set(params).size === params.length &&
        params.every(
          (name) =>
            !['idToken', 'constructor', 'prototype'].includes(name) &&
            !d.searchParams?.includes(name),
        ),
      '路徑參數重複或使用保留名稱',
    )
  }
  assert.ok(!d.api.includes('http') || d.context !== 'auth', '平台登入由 Firebase 與 LINE 身分接線提供')
  assert.ok(
    !d.api.includes('http') || d.operation !== 'index',
    'HTTP 路徑保留 index 給 TanStack index route',
  )
  assert.ok(
    !d.page || (d.ui && d.page.split('/')[1] !== 'api' && !d.page.split('/').includes('index')),
    '頁面需要 UI 與可用路徑',
  )
  assert.ok(
    d.kind !== 'view' ||
      ((d.ui || d.chat?.action === 'reply') &&
        !d.api.length &&
        !d.domain &&
        d.dependency === 'none' &&
        d.actor === 'anonymous'),
    '靜態 UI 不需要業務層或私人資料',
  )
  assert.ok(!(d.api.length && d.dependency === 'port'), 'API 需要具體 adapter')
  assert.ok(d.chat?.action !== 'open-page' || d.page, 'URI 入口需要頁面')
  assert.ok(
    !d.chat || d.chat.action === 'process-event' || d.page || d.chat.reply || d.chat.message,
    '純聊天功能需要公開降級文字',
  )
  assert.ok(
    d.chat?.action !== 'private-command' ||
      (d.kind === 'command' &&
        d.actor === 'line-user' &&
        d.chat.conversations.includes('user') &&
        d.dependency !== 'port'),
    '私人 postback 需要已授權的 1:1 Command',
  )
  if (d.chat?.action === 'process-event') {
    if (d.chat.delivery === 'reply') {
      assert.ok(
        [
          'follow',
          'join',
          'memberJoined',
          'message',
          'messageEdited',
          'beacon',
          'accountLink',
          'videoPlayComplete',
        ].includes(d.chat.event!) && d.chat.reply,
        '背景回覆需要可回覆的事件與公開文字',
      )
    } else assert.ok(!d.chat.reply, '背景事件的回覆文字需要選擇 reply')
    assert.ok(d.kind === 'command' && d.dependency !== 'port', '背景事件需要可組裝的 Command')
    assert.ok(
      d.actor !== 'line-user' || d.chat.conversations.every((source) => source === 'user'),
      '私人事件只可使用一對一來源',
    )
  }
  return d
}

interface ComponentSelection {
  kind: string
  name: string
  reuse?: true
  port?: string
}

interface FeatureComponent extends ComponentSelection, ReturnType<typeof planComponent> {
  portPath?: string
}

export function plannedComponents(d: Decision): FeatureComponent[] {
  const planned = new Map<string, FeatureComponent>()
  function select(selection: ComponentSelection) {
    const part = planComponent('context', d.context, selection.kind, selection.name)
    assert.ok(
      d.kind !== 'view' || componentDecision(selection.kind).staticView,
      key(d) + ' 靜態展示不可選取業務構件：' + selection.kind,
    )
    if (!selection.reuse)
      assertPrivateContractOwnership(d.context, selection.kind, selection.name, part)
    const component = { ...part, ...selection }
    assert.ok(!planned.has(part.path), key(d) + ' 重複選取構件：' + part.path)
    planned.set(part.path, component)
    return component
  }
  for (const selection of d.components ?? []) select(selection)
  for (const adapter of planned.values()) {
    if (!adapter.port) continue
    const portKind = adapter.definition.implementsPort?.kind
    assert.ok(!adapter.reuse && portKind, key(d) + ' 此構件無法宣告輸出埠：' + adapter.path)
    const target = planComponent('context', d.context, portKind, adapter.port)
    const port = planned.get(target.path) ?? select({ kind: portKind, name: adapter.port })
    assert.equal(port.kind, portKind, key(d) + ' 綁定構件類型與埠不符：' + target.path)
    assertSafeTarget(port.path)
    adapter.source = renderBoundAdapter(
      adapter,
      port,
      portKind,
      existsSync(port.path) ? readFileSync(port.path, 'utf8') : port.source,
    )
    adapter.portPath = port.path
  }
  return [...planned.values()]
}

export function componentSummary(component: FeatureComponent) {
  const label = component.reuse ? '重用構件 ' : '構件 '
  const port = component.portPath
    ? ' → [' + component.port + '](../../' + component.portPath + ')'
    : ''
  return (
    '| ' +
    label +
    component.kind +
    ' | [' +
    component.name +
    '](../../' +
    component.path +
    ')' +
    port +
    ' |'
  )
}

export function paths(d: Decision) {
  const root = 'src/contexts/' + d.context + '/'
  const op = d.operation
  const parts: Partial<Record<Role, string>> = {}
  if (d.line?.channelToken)
    parts.channelToken = root + 'adapters/out/' + op + '.channel-token.server.ts'
  if (d.line?.liffAdmin) parts.liffAdmin = root + 'adapters/out/' + op + '.liff-admin.server.ts'
  if (d.line?.queue) parts.queue = root + 'adapters/out/' + op + '.delivery.server.ts'
  if (d.line?.bot) parts.bot = root + 'adapters/out/' + op + '.bot.server.ts'
  if (d.line?.service) parts.service = root + 'adapters/out/' + op + '.notifier.server.ts'
  if (d.line?.liff) parts.liff = root + 'ui/' + op + '.liff.ts'
  if (d.domain) parts.domain = root + 'domain/' + op + '.ts'
  if (d.kind !== 'view')
    parts.useCase =
      root + 'application/' + (d.kind === 'query' ? 'queries' : 'commands') + '/' + op + '.ts'
  if (d.dependency !== 'none') parts.port = root + 'application/ports/out/' + op + '.ts'
  if (d.dependency === 'adapter') parts.adapter = root + 'adapters/out/' + op + '.server.ts'
  if (
    d.chat?.action === 'process-event' ||
    d.reuse?.composition ||
    d.chat?.action === 'private-command' ||
    parts.adapter
  )
    parts.composition = root + 'composition/' + op + '.server.ts'
  if (d.api.length) {
    parts.input = root + 'adapters/in/' + op + '.input.ts'
    parts.contractInput = root + 'adapters/in/' + op + '.contract-input.ts'
  }
  if (d.api.includes('rpc')) parts.rpc = root + 'adapters/in/' + op + '.functions.ts'
  if (d.api.includes('http')) {
    parts.httpHandler = root + 'adapters/in/' + op + '.http.server.ts'

  }
  if (d.chat) parts.chat = root + 'adapters/in/' + op + '.line.ts'
  Object.assign(parts, featureRoutes(d))
  if (d.ui) parts.ui = root + 'ui/' + op + '.tsx'
  if (d.tanstack?.includes('react-query')) {
    parts.query = root + 'ui/' + op + '.query.tsx'
    parts.queryOptions = root + 'ui/' + op + '.query-options.ts'
  }
  if (d.tests) parts.test = root + 'tests/application/' + op + '.test.ts'
  for (const [role, path] of Object.entries(d.reuse ?? {})) {
    const r = role as Role
    const layer: Partial<Record<Role, string[]>> = {
      domain: ['domain/'],
      port: ['application/ports/'],
      useCase: [d.kind === 'query' ? 'application/queries/' : 'application/commands/'],
      input: ['contracts/', 'adapters/in/'],
      adapter: ['adapters/out/'],
      composition: ['composition/'],
      ui: ['ui/'],
      queryOptions: ['ui/'],
      test: ['tests/'],
    }
    const publicUI = r === 'ui' && /^src\/contexts\/[a-z][a-z0-9-]*\/ui\/index\.ts$/.test(path)
    assert.ok(
      parts[r] &&
        normalize(path) === path &&
        (publicUI || layer[r]?.some((prefix) => path.startsWith(root + prefix))),
      '無效的共用來源 ' + path,
    )
    assert.ok(statSync(path, { throwIfNoEntry: false })?.isFile(), '找不到共用檔 ' + path)
    parts[r] = path
  }
  return parts
}

export function readCatalog(dir = operationDir, proposed?: Decision): Decision[] {
  const used = new Set<string>(['route:/api/line/webhook'])
  function reserve(id: string) {
    assert.ok(!used.has(id), '重複註冊 ' + id)
    used.add(id)
  }
  const decisions = (existsSync(dir) ? readdirSync(dir) : [])
    .filter((p) => p.endsWith('.json'))
    .sort()
    .map((file) => {
      const d = parseDecision(JSON.parse(readFileSync(dir + '/' + file, 'utf8')))
      assert.equal(basename(file, '.json'), key(d), '契約檔名須與操作相符')
      return d
    })
  if (proposed && !decisions.some((d) => key(d) === key(proposed))) decisions.push(proposed)
  const operationFiles = new Set(
    decisions.flatMap((d) =>
      Object.entries(paths(d))
        .filter(([role]) => !d.reuse?.[role as Role])
        .map(([, file]) => file),
    ),
  )
  const componentOwners = new Map<string, string>()
  const reusedComponents = new Map<string, ReturnType<typeof plannedComponents>[number]>()
  const sharedOperations = new Map<string, { id: string; fingerprint: string }>()
  for (const d of decisions) {
    const planned = paths(d)
    for (const component of plannedComponents(d)) {
      if (component.reuse) {
        reusedComponents.set(component.kind + ':' + component.path, component)
        continue
      }
      const owner = componentOwners.get(component.path)
      assert.ok(
        !owner && !operationFiles.has(component.path),
        key(d) +
          ' 構件路徑衝突：' +
          component.path +
          (owner ? ' 已屬於 ' + owner : ' 已作為操作檔案'),
      )
      componentOwners.set(component.path, key(d))
    }
    const semantics = [
      d.kind,
      d.actor,
      d.audience,
      d.resource,
      d.permission,
      d.idempotency && [d.idempotency.strategy, d.idempotency.fields, d.idempotency.meaning],
    ]
    for (const role of ['useCase', 'queryOptions'] as const) {
      const file = planned[role]
      if (!file) continue
      const fingerprint = JSON.stringify(
        role === 'useCase'
          ? semantics
          : [
              semantics,
              planned.useCase,
              resourceParams(d.page),
              d.searchParams ?? [],
              d.staleTimeMs ?? 0,
            ],
      )
      const previous = sharedOperations.get(file)
      if (previous)
        assert.equal(
          fingerprint,
          previous.fingerprint,
          key(d) + ' 與 ' + previous.id + ' 的重用契約不符：' + file,
        )
      else sharedOperations.set(file, { id: key(d), fingerprint })
    }
    if (d.page) reserve('route:' + d.page.replace(/\$[a-z][a-zA-Z0-9]*/g, '$'))
    if (d.api.includes('http')) reserve('route:' + endpoint(d))
    if (d.chat)
      for (const source of d.chat.conversations) {
        if (d.chat.event)
          reserve([source, 'event', d.chat.event, d.chat.messageType].filter(Boolean).join(':'))
        else {
          reserve(source + ':text:' + d.chat.text)
          reserve(source + ':postback:' + d.chat.postback)
        }
      }
  }
  assert.ok(decisions.filter((d) => d.richMenu).length <= 20, 'Rich Menu 最多支援 20 個入口')
  checkReusableComponents([...reusedComponents.values()])
  return decisions
}

export function decisionSummary(d: Decision) {
  const interfaces = [
    ...d.api.map((a) => (d.method ?? 'POST') + ' ' + (a === 'rpc' ? 'Server Function' : 'HTTP')),
    ...(d.page ? [(d.pageLayout ? 'Workspace ' : 'MINI App ') + d.page] : []),
  ]
  return [
    '<!-- decision:start -->',
    '### 已選能力',
    '',
    '| 決策 | 機器契約 |',
    '|---|---|',
    '| 操作 | ' + key(d) + ' · ' + d.kind + ' |',
    '| 正式入口 | ' + (d.productionEnabled ? '啟用' : '關閉') + ' |',
    '| 身分與授權 | ' + [d.actor, d.resource, d.permission].join(' · ') + ' |',
    '| API 與頁面 | ' + (interfaces.join('、') || '無') + ' |',
    ...(d.httpErrors
      ? [
          '| HTTP 錯誤 | ' +
            Object.entries(d.httpErrors)
              .map(([name, code]) => name + ' → ' + code)
              .join('、') +
            ' |',
        ]
      : []),
    ...(d.searchParams ? ['| 搜尋欄位 | ' + d.searchParams.join('、') + ' |'] : []),
    ...(d.staleTimeMs !== undefined
      ? [
          '| ' +
            (d.tanstack?.includes('react-query') ? 'Query' : 'Router') +
            ' Cache | ' +
            d.staleTimeMs +
            ' ms |',
        ]
      : []),
    '| 聊天入口 | ' +
      (d.chat
        ? [
            d.chat.conversations.join('、'),
            ...(d.chat.event
              ? [d.chat.event, d.chat.messageType].filter(Boolean)
              : [d.chat.text, d.chat.postback]),
            d.chat.action,
            d.chat.message?.type ?? d.chat.format ?? 'text',
          ].join(' · ')
        : '無') +
      ' |',
    ...(d.chat?.delivery ? ['| 操作結果投遞 | ' + d.chat.delivery + ' |'] : []),
    ...(d.tanstack ? ['| TanStack | ' + d.tanstack.join('、') + ' |'] : []),
    ...plannedComponents(d).map(componentSummary),
    ...Object.entries(d.reuse ?? {}).map(([role, path]) => '| 重用 ' + role + ' | ' + path + ' |'),
    ...Object.entries(d.line ?? {}).map(
      ([platform, methods]) => '| LINE ' + platform + ' | ' + methods.join('、') + ' |',
    ),
    '| Rich Menu | ' + (d.richMenu ? 'URI' : '無') + ' |',
    '| 受眾與降級 | ' + d.audience + ' · ' + d.fallback + ' |',
    ...(d.idempotency
      ? [
          '| 冪等策略 | ' +
            d.idempotency.strategy +
            ' (' +
            d.idempotency.fields.join(', ') +
            ') · ' +
            d.idempotency.meaning +
            ' |',
        ]
      : []),
    '',
    '[機器契約](./' + key(d) + '.json)',
    '<!-- decision:end -->',
  ].join('\n')
}
