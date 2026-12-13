import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { findPackageJSON, isBuiltin } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseSync } from 'vite'
import { collectionOwners, literalQueryKeys } from './context-boundaries.ts'
import { checkInstructionChains } from './instruction-chain.ts'
import {
  checkModuleCycles,
  referencedModule,
  references,
  loadingBoundaryViolation,
} from './module-graph.ts'

export function isReexportsOnly(program: ReturnType<typeof parseSync>['program']) {
  return (
    program.body.length > 0 &&
    program.body.every(
      (statement) =>
        statement.type === 'ExportAllDeclaration' ||
        (statement.type === 'ExportNamedDeclaration' && Boolean(statement.source)),
    )
  )
}

type Call = {
  line: number
  package?: string
  api?: string
  routeId?: string
  resourcePath?: (string | null)[]
}

type FirestoreReceiver = {
  kind: 'store' | 'collection' | 'document' | 'query' | 'transaction' | 'batch' | 'handles'
  path?: (string | null)[]
}

type Expression = {
  type?: string
  start?: number
  name?: string
  value?: unknown
  id?: Expression
  init?: Expression
  left?: Expression
  right?: Expression
  callee?: Expression
  object?: Expression
  property?: Expression
  properties?: { key?: Expression; value?: Expression; computed?: boolean }[]
  computed?: boolean
  params?: Expression[]
  arguments?: Expression[]
  typeAnnotation?: { typeAnnotation?: { typeName?: Expression } }
}

const firestoreReceivers = new Map<string, FirestoreReceiver['kind']>([
  ['Firestore', 'store'],
  ['CollectionReference', 'collection'],
  ['DocumentReference', 'document'],
  ['Query', 'query'],
  ['Transaction', 'transaction'],
  ['WriteBatch', 'batch'],
])
const queryMethods = new Set([
  'where',
  'orderBy',
  'limit',
  'startAt',
  'startAfter',
  'endAt',
  'endBefore',
])
const firestoreMethods = new Map<FirestoreReceiver['kind'], Set<string>>([
  ['store', new Set(['collection', 'doc', 'getAll', 'runTransaction', 'batch'])],
  ['collection', new Set([...queryMethods, 'doc', 'get', 'onSnapshot', 'add'])],
  ['document', new Set(['collection', 'get', 'onSnapshot', 'set', 'create', 'update', 'delete'])],
  ['query', new Set([...queryMethods, 'get', 'onSnapshot', 'count'])],
  ['transaction', new Set(['get', 'getAll', 'set', 'create', 'update', 'delete'])],
  ['batch', new Set(['set', 'create', 'update', 'delete', 'commit'])],
])

function literalArguments(node: Expression) {
  return (node.arguments ?? []).map((argument) =>
    argument.type === 'Literal' && typeof argument.value === 'string' ? argument.value : null,
  )
}

function splitResourcePath(path: string | null): (string | null)[] {
  return path === null ? [null] : path.split('/').filter(Boolean)
}

function sourceLines(source: string) {
  const positions = [0]
  for (const match of source.matchAll(/\n/g)) positions.push(match.index + 1)
  return (offset: number) => {
    let index = positions.length - 1
    while (index > 0 && positions[index] > offset) index--
    return index + 1
  }
}

export function scanSdkCalls(result: ReturnType<typeof parseSync>, source: string): Call[] {
  const lineAt = sourceLines(source)
  const aliases = new Map<string, { package: string; api: string }>()
  const firestoreTypes = new Map<string, FirestoreReceiver['kind']>()
  for (const declaration of result.module.staticImports) {
    for (const entry of declaration.entries) {
      const api = entry.importName.name ?? entry.importName.kind
      const specifier = declaration.moduleRequest.value
      if (!entry.isType) aliases.set(entry.localName.value, { package: specifier, api })
      if (specifier === 'firebase-admin/firestore') {
        const kind = firestoreReceivers.get(api)
        if (kind) firestoreTypes.set(entry.localName.value, kind)
      }
    }
  }
  const calls: Call[] = []
  type Receivers = Map<string, FirestoreReceiver | undefined>

  function firebaseType(node?: Expression): FirestoreReceiver | undefined {
    const name = node?.typeAnnotation?.typeAnnotation?.typeName?.name
    const kind = name && firestoreTypes.get(name)
    return kind ? { kind } : undefined
  }

  /** Recognize both member syntax and literal computed member syntax, not arbitrary dynamic keys. */
  function memberName(node?: Expression) {
    return node?.computed
      ? typeof node.property?.value === 'string'
        ? node.property.value
        : undefined
      : node?.property?.name
  }

  // 從共用交易範圍取出的 Admin SDK 物件，與直接注入的 Firestore 具有相同所有權限制。
  function transactionMember(name?: string): FirestoreReceiver | undefined {
    if (name === 'db') return { kind: 'store' }
    if (name === 'transaction') return { kind: 'transaction' }
  }

  function expressionReceiver(
    expression: Expression | undefined,
    scope: Receivers,
  ): FirestoreReceiver | undefined {
    if (!expression) return undefined
    if (expression.type === 'Identifier') return scope.get(expression.name ?? '')
    if (
      expression.type === 'MemberExpression' &&
      !expression.computed &&
      expressionReceiver(expression.object, scope)?.kind === 'handles'
    )
      return transactionMember(expression.property?.name)
    if (expression.type === 'NewExpression' && expression.callee?.name) {
      if (
        aliases.get(expression.callee.name)?.package === 'firebase-admin/firestore' &&
        firestoreTypes.get(expression.callee.name) === 'store'
      )
        return { kind: 'store' }
    }
    if (expression.type !== 'CallExpression') return undefined
    const callee = expression.callee
    if (callee?.type === 'Identifier') {
      const name = callee.name ?? ''
      const binding = scope.has(name) ? undefined : aliases.get(name)
      if (
        binding?.api === 'firestoreTransaction' &&
        /(?:^|\/)firebase\/admin\/firestore\/transaction-scope\.server(?:\.ts)?$/.test(
          binding.package,
        )
      )
        return { kind: 'handles' }
      if (
        (binding?.package === 'firebase-admin/firestore' && binding.api === 'getFirestore') ||
        (binding?.api === 'adminFirestore' &&
          /(?:^|\/)firebase\/admin\/firestore\/firestore\.server(?:\.ts)?$/.test(binding.package))
      ) {
        return { kind: 'store' }
      }
    }
    const receiver = expressionReceiver(callee?.object, scope)
    const method = memberName(callee)
    if (!receiver || !method) return undefined
    if (receiver.kind === 'store' && method === 'batch') return { kind: 'batch' }
    const args = literalArguments(expression)
    const path = args.length ? splitResourcePath(args[0]) : [null]
    if (method === 'collection' && (receiver.kind === 'store' || receiver.kind === 'document'))
      return { kind: 'collection', path: [...(receiver.path ?? []), ...path] }
    if (method === 'doc' && (receiver.kind === 'store' || receiver.kind === 'collection'))
      return { kind: 'document', path: [...(receiver.path ?? []), ...path] }
    if ((receiver.kind === 'query' || receiver.kind === 'collection') && queryMethods.has(method))
      return { kind: 'query', path: receiver.path }
    return undefined
  }

  function visit(value: unknown, parent: Receivers = new Map(), inTransaction = false) {
    if (!value || typeof value !== 'object') return
    if (Array.isArray(value)) {
      for (const child of value) visit(child, parent)
      return
    }
    const node = value as Expression
    let scope = parent
    if (node.type === 'BlockStatement') scope = new Map(parent)
    if (
      /^(?:ArrowFunctionExpression|FunctionExpression|FunctionDeclaration)$/.test(node.type ?? '')
    ) {
      scope = new Map(parent)
      for (const [index, parameter] of (node.params ?? []).entries()) {
        const binding = parameter.type === 'AssignmentPattern' ? parameter.left : parameter
        if (binding?.name)
          scope.set(
            binding.name,
            firebaseType(binding) ??
              (parameter.type === 'AssignmentPattern'
                ? expressionReceiver(parameter.right, scope)
                : undefined) ??
              (index === 0 && inTransaction ? { kind: 'transaction' } : undefined),
          )
      }
    }
    if (node.type === 'VariableDeclarator' && node.id?.name)
      scope.set(node.id.name, firebaseType(node.id) ?? expressionReceiver(node.init, scope))

    if (node.type === 'VariableDeclarator' && node.id?.type === 'ObjectPattern') {
      const handles = expressionReceiver(node.init, scope)?.kind === 'handles'
      for (const property of node.id.properties ?? []) {
        if (property.value?.name)
          scope.set(
            property.value.name,
            handles && !property.computed ? transactionMember(property.key?.name) : undefined,
          )
      }
    }

    let transactionArgument = -1
    if (node.type === 'CallExpression' || node.type === 'JSXOpeningElement') {
      const callee = node.callee ?? (node.name as Expression | undefined)
      const name = callee?.name ?? memberName(callee)
      const direct = callee?.name && !scope.has(callee.name) ? aliases.get(callee.name) : undefined
      const object = callee?.object?.name
      const namespace = object && !scope.has(object) ? aliases.get(object) : undefined
      const receiver = expressionReceiver(callee?.object, scope)
      const firestore = receiver && name && firestoreMethods.get(receiver.kind)?.has(name)
      const alias =
        direct ??
        (namespace?.api === 'NamespaceObject'
          ? { package: namespace.package, api: name }
          : undefined) ??
        (firestore ? { package: 'firebase-admin/firestore', api: name } : undefined)
      if (firestore && name === 'runTransaction') transactionArgument = 0
      // The canonical native executor takes the database first and callback second.
      // Preserve resource-path ownership checks when an Adapter migrates from the SDK call.
      if (
        direct?.api === 'runFirestoreTransaction' &&
        /(?:^|\/)firebase\/admin\/firestore\/unit-of-work\.server(?:\.ts)?$/.test(direct.package)
      )
        transactionArgument = 1
      if (name && callee?.start !== undefined && alias) {
        const path = firestore
          ? (expressionReceiver(node, scope)?.path ??
            receiver?.path ??
            ((receiver?.kind === 'transaction' || receiver?.kind === 'batch') && name !== 'commit'
              ? expressionReceiver(node.arguments?.[0], scope)?.path
              : undefined))
          : undefined
        calls.push({
          line: lineAt(callee.property?.start ?? callee.start),
          ...alias,
          ...(alias.package === '@tanstack/react-router' &&
            alias.api === 'createFileRoute' && { routeId: literalArguments(node)[0] ?? undefined }),
          ...(path && { resourcePath: path }),
        })
      }
    }
    for (const [field, child] of Object.entries(node)) {
      if (field === 'arguments' && transactionArgument >= 0 && Array.isArray(child)) {
        for (const [index, argument] of child.entries())
          visit(argument, scope, index === transactionArgument)
      } else visit(child, scope)
    }
  }
  visit(result.program)
  return calls
}

const providerSdk =
  /^(?:firebase(?:-admin)?|@google-cloud\/[^/]+|google-auth-library|@vercel\/oidc|@line\/(?:bot-sdk|liff))(?:\/|$)/

function checkPublicDeclarations(contextRoot: string) {
  const sourceRoot = resolve(contextRoot, '../..')
  const config = resolve(sourceRoot, 'tsconfig.json')
  if (!existsSync(config)) return
  const entries = readdirSync(contextRoot, { recursive: true, encoding: 'utf8' }).filter(
    (entry) => {
      const path = entry.replaceAll(sep, '/').split('/').slice(1).join('/')
      return contextEntry.test(path)
    },
  )
  if (!entries.length) return
  const output = mkdtempSync(resolve(tmpdir(), 'public-context-types-'))
  try {
    const modules = resolve(sourceRoot, 'node_modules')
    if (existsSync(modules)) symlinkSync(modules, resolve(output, 'node_modules'), 'junction')
    const environment = ['src', 'mocks'].flatMap((folder) => {
      const dir = resolve(sourceRoot, folder)
      return existsSync(dir)
        ? readdirSync(dir, { recursive: true, encoding: 'utf8' })
            .filter((file) => file.endsWith('.d.ts'))
            .map((file) => resolve(dir, file))
        : []
    })
    const project = resolve(output, 'tsconfig.json')
    writeFileSync(
      project,
      JSON.stringify({
        extends: config,
        files: [...environment, ...entries.map((entry) => resolve(contextRoot, entry))],
        include: [],
        exclude: [],
      }),
    )
    const emitted = spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL('../../node_modules/typescript/bin/tsc', import.meta.url)),
        '--project',
        project,
        '--noEmit',
        'false',
        '--declaration',
        '--emitDeclarationOnly',
        '--rootDir',
        sourceRoot,
        '--outDir',
        output,
      ],
      { stdio: 'inherit', cwd: sourceRoot },
    )
    if (emitted.error) throw emitted.error
    assert.equal(emitted.status, 0, '無法產生公開契約型別')
    const visited = new Set<string>()
    function inspect(file: string) {
      if (visited.has(file)) return
      visited.add(file)
      const path = relative(output, file).replaceAll(sep, '/')
      assert.ok(
        !/^src\/(?:integrations\/|contexts\/[^/]+\/adapters\/)/.test(path),
        '公開簽章不得引用供應商整合或 Context Adapter：' + path,
      )
      const parsed = parseSync(file, readFileSync(file, 'utf8'))
      if (parsed.errors.length) throw parsed.errors
      for (const ref of references(parsed.program)) {
        const specifier = (ref as { value?: unknown })?.value
        if (typeof specifier !== 'string') continue
        assert.ok(!providerSdk.test(specifier), path + ' 公開簽章不得引用 ' + specifier)
        const target = specifier.startsWith('@/')
          ? resolve(output, 'src', specifier.slice(2))
          : specifier.startsWith('.')
            ? resolve(dirname(file), specifier)
            : undefined
        if (!target) continue
        const stem = target.replace(/\.(?:tsx?|m?js)$/, '')
        const declaration = [target, stem + '.d.ts', resolve(stem, 'index.d.ts')].find(
          (candidate) => candidate.endsWith('.d.ts') && existsSync(candidate),
        )
        assert.ok(declaration, path + ' 無法解析公開簽章引用 ' + specifier)
        inspect(declaration)
      }
    }
    for (const entry of entries) {
      inspect(resolve(output, relative(sourceRoot, contextRoot), entry.replace(/\.ts$/, '.d.ts')))
    }
  } finally {
    rmSync(output, { recursive: true, force: true })
  }
}

const layers: Record<string, readonly string[]> = {
  framework: ['framework', 'routes', 'app'],
  app: ['app', 'contexts', 'routes', 'infrastructure', 'shadcn'],
  routes: [
    'routes',
    'app',
    'bootstrap',
    'contexts',
    'core',
    'environments',
    'infrastructure',
    'shadcn',
  ],
  bootstrap: ['bootstrap', 'contexts', 'core', 'environments', 'infrastructure'],
  contexts: ['contexts', 'core'],
  infrastructure: ['infrastructure', 'core', 'contexts', 'environments'],
  core: ['core'],
  environments: ['environments'],
  shadcn: ['shadcn'],
}

const requiredDirectories = [
  '',
  'app',
  'app/pages',
  'app/features',
  'app/widgets',
  'app/workflows',
  'app/layouts',
  'app/styles',
  'routes',
  'routes/api',
  'routes/functions',
  'bootstrap',
  'bootstrap/operations',
  'bootstrap/events',
  'bootstrap/dependencies',
  'environments',
  'core',
  'core/operation',
  'core/command',
  'core/query',
  'core/event',
  'core/identity',
  'core/authorization',
  'core/transaction',
  'core/resource',
  'contexts',
  'contexts/account',
  'contexts/iam',
  'contexts/repository',
  'contexts/project',
  'contexts/contract',
  'contexts/notification',
  'contexts/interaction',
  'contexts/explore',
  'contexts/automation',
  'infrastructure',
  'infrastructure/schema',
  'infrastructure/persistence',
  'infrastructure/messaging',
  'infrastructure/messaging/event-bus',
  'infrastructure/messaging/command-bus',
  'infrastructure/messaging/message-bus',
  'infrastructure/execution',
  'infrastructure/scheduling',
  'infrastructure/observability',
  'infrastructure/http',
  'infrastructure/integrations',
  'infrastructure/integrations/firebase',
  'infrastructure/integrations/line',
  'shadcn',
]

const contextEntry =
  /^contracts\/(?:index|client|application|persistence|activity|contract-document)\.ts$/
const operationInput = /^contracts\/operations\/[\w./-]+\.ts$/
const serverModule = /\.server\.[cm]?tsx?$/
const browserModule = /\.browser\.[cm]?tsx?$/
const generatedRouteTree = 'routeTree.gen.ts'
const i18nGenerated = 'app/i18n/generated/'
const i18nPublic = new Set([
  'app/i18n/locale.ts',
  'app/i18n/formatting.ts',
  i18nGenerated + 'messages.js',
  i18nGenerated + 'runtime.js',
])

/** Generated compiler artifacts are external-runtime leaves, not authored business modules.
 * Only the server entry can import the server artifact; UI consumers use public generated entries.
 */
function checkI18nEdge(source: string, target: string, message: string) {
  if (target === i18nGenerated + 'server.js') {
    assert.equal(source, 'server.ts', message + ' i18n Server middleware 僅限框架入口')
    return
  }
  assert.ok(i18nPublic.has(target), message + ' i18n 僅限公開呈現入口')
  assert.ok(
    source.startsWith('app/') ||
      source === 'router.tsx' ||
      /^routes\/(?!api\/|functions\/)/.test(source),
    message + ' i18n 僅屬於呈現層',
  )
}

function browserSource(path: string) {
  return (
    path.startsWith('app/') ||
    browserModule.test(path) ||
    /^routes\/(?!api\/|functions\/)/.test(path)
  )
}

function checkLayerEdge(source: string, target: string, message: string, typeOnly: boolean) {
  const [from, area, ...sourceParts] = source.split('/')
  const [to, owner, ...targetParts] = target.split('/')
  const sourceLayer = source.includes('/') ? from : 'framework'
  const targetLayer = target.includes('/') ? to : 'framework'
  assert.ok(layers[sourceLayer]?.includes(targetLayer), message + ' 違反架構依賴方向')

  const transport = from === 'routes' && (area === 'api' || area === 'functions')
  if (from === 'routes') {
    if (transport) assert.notEqual(to, 'app', message + ' 傳輸入口不可依賴呈現層')
    else
      assert.ok(
        to === 'app' ||
          to === 'shadcn' ||
          to === 'contexts' ||
          (to === 'routes' &&
            owner !== 'api' &&
            (owner !== 'functions' || target.endsWith('.functions.ts'))),
        message + ' 頁面路由只可使用 App、客戶端契約、頁面路由與公開 RPC',
      )
  }
  if (to === 'app' && owner === 'i18n') {
    checkI18nEdge(source, target, message)
    return
  }
  if (from === 'app' && area === 'i18n') assert.fail(message + ' i18n 不可依賴業務或其他呈現模組')
  const browser = browserSource(source)
  if (browser && !typeOnly)
    assert.ok(!serverModule.test(target), message + ' 瀏覽器不得匯入 Server')
  if (serverModule.test(source) && !typeOnly)
    assert.ok(!browserModule.test(target), message + ' Server 不得匯入瀏覽器實作')
  if (to === 'infrastructure' && owner === 'execution')
    assert.ok(
      from === 'bootstrap' &&
        source.endsWith('.server.ts') &&
        target === 'infrastructure/execution/poll.server.ts',
      message + ' 執行機制僅由 Bootstrap 經具名 Server 入口組裝',
    )
  if (from === 'app' && to === 'routes')
    assert.ok(
      owner === 'functions' && target.endsWith('.functions.ts'),
      message + ' App 僅可呼叫 RPC',
    )
  if (from === 'app' && area === 'layouts')
    assert.ok(
      to === 'shadcn' ||
        to === 'contexts' ||
        (to === 'app' &&
          ['layouts', 'widgets', 'workflows', 'features', 'feedback'].includes(owner)),
      message + ' Layout 只組合共用 UI、公開呈現入口與客戶端契約',
    )
  if (
    to === 'app' &&
    owner === 'layouts' &&
    (from !== 'app' || area !== 'layouts' || sourceParts[0] !== targetParts[0])
  )
    assert.match(
      target,
      /^app\/layouts\/[a-z-]+\/[a-z-]+-(?:layout|context|entry)\.tsx?$/,
      message + ' 請經由版型公開入口，Shell、導航與選單屬於版型內部',
    )
  if (from === 'app' && area === 'pages')
    assert.ok(
      to === 'shadcn' ||
        to === 'contexts' ||
        (to === 'app' &&
          ['pages', 'layouts', 'widgets', 'workflows', 'features', 'feedback'].includes(owner)),
      message + ' 頁面只組合 App、shadcn 與客戶端契約',
    )
  if (from === 'app' && (area === 'widgets' || area === 'workflows'))
    assert.ok(
      to === 'shadcn' ||
        to === 'contexts' ||
        (to === 'app' &&
          (['features', 'feedback', 'workflows'].includes(owner) ||
            (area === 'widgets' && owner === 'widgets'))),
      message + ' 跨域組合必須經由公開的領域 UI、應用能力或客戶端契約',
    )
  if (from === 'app' && area === 'feedback')
    assert.equal(to, 'shadcn', message + ' 共用呈現工具須與領域無關')
  if (to === 'app' && from === 'routes')
    assert.ok(
      ['pages', 'layouts', 'styles', 'features'].includes(owner),
      message + ' 請使用 App 公開入口',
    )

  if (
    to === 'app' &&
    owner === 'features' &&
    (area !== 'features' || sourceParts[0] !== targetParts[0])
  )
    assert.ok(
      /^index\.tsx?$/.test(targetParts[1] ?? '') ||
        (from === 'app' && area === 'workflows' && targetParts[1] === 'query-keys.ts') ||
        /^app\/features\/[^/]+\/[^/]+\/index\.ts$/.test(target),
      message + ' 請經由 Feature 公開入口',
    )
  if (from === 'app' && area === 'features' && to === 'app') {
    assert.ok(
      owner === 'features' || owner === 'feedback',
      message + ' Feature 不可依賴頁面或版型、Widget 或 Workflow',
    )
    if (owner === 'features')
      assert.equal(
        sourceParts[0],
        targetParts[0],
        message + ' 領域 UI 只可依賴同一 Feature 或共用呈現工具',
      )
  }
  if (
    to === 'app' &&
    (owner === 'widgets' || owner === 'workflows') &&
    (from !== 'app' || area !== owner || sourceParts[0] !== targetParts[0])
  )
    assert.match(
      target,
      /^app\/(?:widgets|workflows)\/[a-z-]+\/index\.ts$/,
      message + ' 請經由 Widget 或 Workflow 公開入口',
    )
  if (from === 'app' && ['widgets', 'workflows'].includes(area) && sourceParts[1] === 'index.ts')
    assert.ok(
      to === 'app' && owner === area && sourceParts[0] === targetParts[0],
      message + ' 組合入口僅能匯出本能力',
    )
  if (from === 'app' && to === 'infrastructure')
    assert.ok(
      /^infrastructure\/integrations\/(?:firebase\/client\/|line\/(?:index\.ts$|mini-app\/(?:initialize|session|sharing|messaging|url)\.ts$|messaging\/chat\/chat-export\.browser\.ts$|messaging\/rich-menu\/(?:grid|artwork)\.ts)|google-maps\/(?:coordinates|interactive-map\.browser)\.ts)/.test(
        target,
      ),
      message + ' App 只可使用公開的瀏覽器整合介面',
    )
  if (to === 'bootstrap' && from === 'routes')
    assert.ok(
      transport && (owner === 'operations' || owner === 'index.server.ts'),
      message + ' 請使用 Bootstrap 操作入口',
    )
  if (to === 'contexts' && (from !== 'contexts' || area !== owner)) {
    const entry = targetParts.join('/')
    assert.ok(
      contextEntry.test(entry) ||
        ((transport || browser || from === 'bootstrap') && operationInput.test(entry)),
      message + ' 跨模組私有匯入',
    )
    if (from === 'app' || from === 'routes')
      assert.notEqual(entry, 'contracts/index.ts', message + ' 呈現與傳輸使用具名客戶端或操作契約')
    if (from === 'contexts')
      assert.equal(entry, 'contracts/index.ts', message + ' 跨域只可依賴公開契約')
    if (browser)
      assert.ok(
        /^contracts\/(?:index|client|activity|contract-document)\.ts$/.test(entry) ||
          operationInput.test(entry),
        message,
      )
    if (from === 'infrastructure')
      assert.notEqual(entry, 'contracts/application.ts', message + ' 出站 Adapter 不可執行用例')
  }
  if (from === 'contexts' && to === 'contexts' && area === owner) {
    const part = sourceParts[0]
    const other = targetParts[0]
    if (part === 'domain') assert.equal(other, 'domain', message)
    if (part === 'application')
      assert.ok(
        other === 'application' ||
          other === 'domain' ||
          /^contracts\/(?:index|activity|contract-document)\.ts$/.test(targetParts.join('/')),
        message,
      )
  }
}

function checkCoreEffects(value: unknown, location: string) {
  if (!value || typeof value !== 'object') return
  const node = value as Expression
  const callee = node.callee
  if (node.type === 'CallExpression' || node.type === 'NewExpression') {
    const member = callee?.computed ? callee.property?.value : callee?.property?.name
    const api =
      callee?.name ?? (callee?.object?.name && member && `${callee.object.name}.${member}`)
    const ambientDate =
      api === 'Date' && (node.type === 'CallExpression' || !node.arguments?.length)
    assert.ok(
      !ambientDate &&
        !/^(?:fetch|setTimeout|setInterval|Date\.now|Math\.random|performance\.now|crypto\.(?:randomUUID|getRandomValues)|globalThis\.(?:fetch|setTimeout|setInterval))$/.test(
          String(api),
        ),
      location + ' Core 不可呼叫非確定性或 I/O API ' + String(api),
    )
  }
  for (const child of Object.values(node)) checkCoreEffects(child, location)
}

function checkPresentationCalls(value: unknown, location: string) {
  if (!value || typeof value !== 'object') return
  const node = value as Expression
  if (node.type === 'CallExpression') {
    const name = node.callee?.name ?? node.callee?.property?.name
    if (location.startsWith('app/pages/'))
      assert.notEqual(name, 'useQuery', location + ' → 查詢由具名 Feature 提供')
    assert.ok(
      name !== 'fetch' && name !== 'useMutation' && name !== 'mutationOptions',
      location + ' → ' + name + ' 應由具名 Feature 管理',
    )
  }
  for (const child of Object.values(node)) checkPresentationCalls(child, location)
}

/** Raw server provider requests use the shared single-attempt HTTP transport.
 * Detect direct native fetch calls, including conventional global member access.
 * SDK-internal requests and browser adapters have their own runtime boundary.
 */
export function checkProviderHttpBoundary(value: unknown, location: string) {
  if (
    !/^infrastructure\/integrations\/.+\.server\.ts$/.test(location) ||
    !value ||
    typeof value !== 'object'
  )
    return
  const node = value as Expression
  if (node.type === 'CallExpression') {
    const member = node.callee?.computed ? node.callee.property?.value : node.callee?.property?.name
    const globalMember =
      ['globalThis', 'global'].includes(node.callee?.object?.name ?? '') && member === 'fetch'
    assert.ok(
      node.callee?.name !== 'fetch' && !globalMember,
      location + ' provider HTTP must use upstream/upstreamResponse',
    )
  }
  for (const child of Object.values(node)) checkProviderHttpBoundary(child, location)
}

/** Persistence has one native opening mechanism; ownership scanning follows its callback. */
export function checkPersistenceTransactionBoundary(source: string, calls: readonly Call[]) {
  for (const call of calls) {
    if (
      source.startsWith('infrastructure/persistence/') &&
      call.package === 'firebase-admin/firestore' &&
      call.api === 'runTransaction'
    )
      assert.fail(
        source +
          ':' +
          call.line +
          ' Persistence native transaction must use runFirestoreTransaction',
      )
    if (
      call.api === 'runFirestoreTransaction' &&
      /(?:^|\/)firebase\/admin\/firestore\/unit-of-work\.server(?:\.ts)?$/.test(call.package ?? '')
    )
      assert.ok(
        source.startsWith('infrastructure/'),
        source +
          ':' +
          call.line +
          ' Native executor belongs to Infrastructure; use UnitOfWork/readFirestoreSnapshot',
      )
  }
}

/** A migration baseline records existing native openings only. New openings and stale allowances both fail. */
export function checkBootstrapTransactionBoundary(
  source: string,
  calls: readonly Call[],
  legacy: number,
) {
  if (!source.startsWith('bootstrap/')) return
  const native = calls.filter(
    (call) =>
      (call.package === 'firebase-admin/firestore' && call.api === 'runTransaction') ||
      (call.api === 'withFirestoreTransactionScope' &&
        /(?:^|\/)firebase\/admin\/firestore\/transaction-scope\.server(?:\.ts)?$/.test(
          call.package ?? '',
        )),
  )
  assert.ok(
    native.length <= legacy,
    source +
      ':' +
      (native[legacy]?.line ?? 0) +
      ' 原生交易應由共用 UnitOfWork 執行；禁止新增 Bootstrap 直接交易接線',
  )
  assert.equal(native.length, legacy, source + ' 已收斂原生交易，須同步移除遷移基線')
}

function verifyArchitecture(root: string, includeView: boolean, requireLayout: boolean) {
  const src = resolve(root, '..')
  const pathOf = (file: string) => relative(resolve(src, '..'), file).replaceAll(sep, '/')
  const localName = (file: string) => relative(src, file).replaceAll(sep, '/')
  const contextNames = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
  if (requireLayout) {
    checkInstructionChains(resolve(src, '..'))
    for (const dir of requiredDirectories)
      assert.ok(
        statSync(resolve(src, dir), { throwIfNoEntry: false })?.isDirectory(),
        '缺少架構目錄 ' + dir,
      )
    for (const entry of ['bootstrap/index.server.ts', generatedRouteTree, 'router.tsx', 'start.ts'])
      assert.ok(existsSync(resolve(src, entry)), '缺少架構入口 ' + entry)
    for (const name of contextNames)
      for (const file of ['CONTEXT.md', 'language.md'])
        assert.ok(existsSync(resolve(root, name, file)), name + ' 缺少 ' + file)
  }
  for (const entry of readdirSync(src, { withFileTypes: true }))
    if (entry.isDirectory())
      assert.ok(
        entry.name !== 'framework' && entry.name in layers,
        '原始碼缺少架構所有者：' + entry.name,
      )
  for (const name of contextNames) {
    for (const document of ['CONTEXT.md', 'language.md']) {
      const file = resolve(root, name, document)
      if (!existsSync(file)) continue
      for (const link of readFileSync(file, 'utf8').matchAll(/\]\(([^\s)]+)\)/g)) {
        const target = decodeURIComponent(link[1].split('#')[0])
        if (target && !/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(target))
          assert.ok(
            existsSync(resolve(dirname(file), target)),
            file + ' 引用不存在的路徑：' + target,
          )
      }
    }
  }
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.[cm]?tsx?$/.test(file) && !file.startsWith(i18nGenerated))
    .map((file) => resolve(src, file))
    .sort()
  const modules = new Set(files)
  const production = (file: string) => !/(?:^|\/)tests\/|\.test\.[^.]+$/.test(localName(file))
  const ownedCollections = collectionOwners(root, contextNames, (file) =>
    readFileSync(file, 'utf8'),
  )
  const edges = new Map<string, Set<string>>()
  const runtimeEdges = new Map<string, Set<string>>()
  const staticEdges = new Map<string, Set<string>>()
  const restrictedBrowserImports = new Map<string, string>()
  const domainDefinitions = new Set<string>()
  const httpEntries = new Map<string, string>()
  const apiRoutes = new Map<string, string>()
  const baselinePath = resolve(src, '../tests/architecture/bootstrap-transaction-baseline.json')
  const legacyTransactions: Record<string, number> = requireLayout
    ? JSON.parse(readFileSync(baselinePath, 'utf8'))
    : {}
  const checkedTransactions = new Set<string>()
  const nodes = []
  const dependencies = []
  const persistence = []
  for (const file of files) {
    if (!production(file)) continue
    const source = localName(file)
    const [layer, area, group, capability] = source.split('/')
    const content = readFileSync(file, 'utf8')
    const parsed = parseSync(file, content)
    assert.equal(parsed.errors.length, 0, '無法解析 ' + source)
    if (layer === 'app' && area === 'layouts')
      assert.match(
        source,
        /^app\/layouts\/[a-z-]+\/[a-z-]+\.tsx?$/,
        source + ' 版型須依共用範圍分組',
      )
    if (layer === 'app' && area === 'pages') {
      assert.ok(
        !/(?:^|\/)[_${]|\/(?:page|index|route)\.tsx?$/.test(source),
        source + ' 頁面路徑須以業務語意命名',
      )
      if (source.endsWith('.tsx'))
        assert.match(source, /\/[a-z][a-z-]*-(?:page|overview)\.tsx$/, source + ' 頁面缺少具名檔案')
    }
    if (layer === 'app')
      assert.doesNotMatch(
        content,
        /['"\x60]\/_mini-app(?:[/'"\x60])/,
        source + ' App 不可引用 Route ID',
      )
    if (layer === 'app' && ['widgets', 'workflows'].includes(area) && capability === 'index.ts')
      assert.ok(
        isReexportsOnly(parsed.program) &&
          parsed.program.body.every((statement) => statement.type === 'ExportNamedDeclaration'),
        source + ' 組合入口須以具名再匯出公開契約',
      )
    if (layer === 'routes' && area !== 'functions' && group !== 'handlers')
      assert.match(
        source,
        /^routes\/(?:__root\.tsx|(?:[^/.]+\/)*(?:route|index|-[a-z][\w-]*)\.tsx?)$/,
        source + ' 須使用 Directory Routes',
      )
    if (!source.includes('/'))
      assert.match(
        source,
        /^(?:router\.tsx|start\.ts|server\.ts|routeTree\.gen\.ts)$/,
        source + ' 須由具名層級管理',
      )
    if (layer !== 'environments')
      assert.doesNotMatch(
        content,
        /\b(?:process|import\.meta)\.env\b/,
        source + ' 環境變數由 environments 管理',
      )
    if (
      (layer === 'app' && (area === 'pages' || area === 'layouts')) ||
      (layer === 'routes' && area !== 'api' && area !== 'functions')
    )
      checkPresentationCalls(parsed.program, source)
    if (layer === 'core') checkCoreEffects(parsed.program, source)
    checkProviderHttpBoundary(parsed.program, source)
    const lineAt = sourceLines(content)
    const imports = new Set<string>()
    edges.set(file, imports)
    const runtimeImports = new Set<string>()
    runtimeEdges.set(file, runtimeImports)
    const staticImports = new Set<string>()
    staticEdges.set(file, staticImports)
    const calls = scanSdkCalls(parsed, content)
    checkBootstrapTransactionBoundary(source, calls, legacyTransactions[source] ?? 0)
    checkPersistenceTransactionBoundary(source, calls)
    if (Object.hasOwn(legacyTransactions, source)) checkedTransactions.add(source)
    const httpPath = /\/\*\* @publicHttpRoute (\/api\/\S+) \*\//.exec(content)?.[1]
    if (httpPath) {
      assert.ok(!httpEntries.has(httpPath), 'HTTP 路由重複登記 ' + httpPath)
      httpEntries.set(httpPath, file)
    }
    for (const call of calls) {
      const location = source + ':' + call.line
      if (call.package === '@tanstack/react-start' && call.api === 'createServerFn')
        assert.match(
          source,
          /^routes\/functions\/.+\.functions\.ts$/,
          location + ' Server Function 放置錯誤',
        )
      if (call.package === '@tanstack/react-router' && call.api === 'createFileRoute') {
        assert.ok(
          layer === 'routes' &&
            area !== 'functions' &&
            group !== 'handlers' &&
            !/\/-[^/]+\.tsx?$/.test(source),
          location + ' 請在正式 File Route 宣告路由',
        )
        if (call.routeId?.startsWith('/api/')) apiRoutes.set(file, call.routeId)
      }
      if (!['firebase-admin/firestore', 'firebase/firestore'].includes(call.package ?? '')) continue
      if (includeView) persistence.push({ source: pathOf(file), ...call })
      const collection = call.resourcePath?.[0]
      if (layer === 'bootstrap' && call.package === 'firebase-admin/firestore')
        assert.ok(
          call.api !== 'collection' && call.api !== 'doc',
          location + ' 集合與文件讀寫應經來源持久化 Adapter',
        )
      const owner = collection && ownedCollections.get(collection)
      const storageArea =
        (layer === 'infrastructure' && area === 'persistence') ||
        (layer === 'infrastructure' && area === 'messaging' && group === 'event-bus')
      if (call.package === 'firebase-admin/firestore' && storageArea && collection)
        assert.ok(owner, location + ' Firestore 集合缺少所有權宣告 ' + collection)
      if (owner)
        assert.ok(
          storageArea && (group === 'event-bus' ? capability : group) === owner,
          location + ' Firestore 集合由 ' + owner + ' 維護',
        )
    }
    if (layer === 'contexts') {
      assert.ok(
        ['domain', 'application', 'contracts'].includes(group),
        '未登記的 Context 層級：' + source,
      )
      if (group === 'domain') {
        assert.ok(
          capability &&
            !capability.includes('.') &&
            ![
              'entities',
              'aggregates',
              'events',
              'services',
              'policies',
              'value-objects',
              'factories',
              'repositories',
              'errors',
            ].includes(capability),
          source + ' 的第一層應使用領域語言',
        )
        for (const statement of parsed.program.body) {
          if (
            statement.type !== 'ExportNamedDeclaration' ||
            !statement.declaration ||
            !('id' in statement.declaration) ||
            statement.declaration.id?.type !== 'Identifier'
          )
            continue
          const key = area + '/' + statement.declaration.id.name
          assert.ok(!domainDefinitions.has(key), key + ' 在 Domain 重複定義')
          domainDefinitions.add(key)
        }
      }
      if (group === 'application' && ['commands', 'queries'].includes(capability))
        assert.ok(source.split('/').length >= 6, source + ' 須置於具名能力目錄')
    }
    const banned =
      layer === 'bootstrap'
        ? 'perform'
        : source.endsWith('.input.ts')
          ? 'parse'
          : group === 'application' && ['commands', 'queries'].includes(capability)
            ? 'execute'
            : undefined
    if (banned)
      for (const { entries } of parsed.module.staticExports)
        assert.ok(
          !entries.some((e) => !e.isType && e.exportName.name === banned),
          source + ' 的 ' + banned + ' 須以 Context 的業務操作具名',
        )
    if (layer === 'app' || layer === 'routes' || layer === 'contexts') {
      for (const { prefix, start } of literalQueryKeys(parsed.program)) {
        const owner = prefix.split('.', 1)[0]
        const current = layer === 'app' ? group : area
        assert.ok(
          owner === current || !contextNames.includes(owner),
          source + ':' + lineAt(start) + ' 須使用 ' + owner + ' 公開的 Query Key',
        )
      }
    }
    if (includeView)
      nodes.push({
        id: pathOf(file),
        owner: layer === 'contexts' ? area : layer,
        layer: layer === 'contexts' ? group : (area ?? 'framework'),
        ...(layer === 'contexts' &&
          contextEntry.test(source.split('/').slice(2).join('/')) && { publicEntry: group }),
        exports: parsed.module.staticExports.flatMap(({ entries }) =>
          entries.flatMap(({ exportName, isType }) =>
            exportName.name ? [{ symbol: exportName.name, isType }] : [],
          ),
        ),
        entries: calls.filter(
          ({ api }) =>
            api &&
            [
              'createFileRoute',
              'createRootRoute',
              'createRootRouteWithContext',
              'createServerFn',
            ].includes(api),
        ),
      })
    for (const ref of references(parsed.program)) {
      const message = source + ':' + lineAt(ref.start ?? 0) + ' → ' + (ref.value ?? '動態路徑')
      assert.ok(typeof ref.value === 'string' && !ref.glob, message)
      const specifier = ref.value.split('?')[0]
      // 型別與轉匯出也會暴露平台契約，因此一起檢查 SDK 所有權。
      if (/^@line\/(?:bot-sdk|liff)(?:\/|$)/.test(specifier))
        assert.ok(
          source.startsWith('infrastructure/integrations/line/'),
          message + ' LINE SDK 屬於 LINE Integration',
        )
      if (/^app\/features\/[^/]+\/query-keys\.ts$/.test(source))
        assert.ok(ref.typeOnly, message + ' 查詢鍵公開契約不可依賴執行期模組')
      const pageRoute = layer === 'routes' && area !== 'api' && area !== 'functions'
      if ((layer === 'app' && (area === 'pages' || area === 'layouts')) || pageRoute) {
        const workspaceProvider =
          source === 'app/layouts/workspace/workspace-shell.tsx' &&
          specifier === '@tanstack/react-query' &&
          ref.kind === 'ImportDeclaration' &&
          parsed.module.staticImports
            .filter(({ moduleRequest }) => moduleRequest.value === specifier)
            .every(
              ({ entries }) =>
                entries.length > 0 &&
                entries.every(({ importName }) =>
                  ['QueryClient', 'QueryClientProvider'].includes(importName.name ?? ''),
                ),
            )
        assert.ok(
          workspaceProvider ||
            !/^@tanstack\/(?:react-)?(?:query|db|form)(?:-core)?(?:\/|$)/.test(specifier),
          message + ' 頁面、版型與路由須透過 Feature 或 Workflow 管理資料互動',
        )
      }
      if (layer === 'shadcn')
        assert.ok(
          !providerSdk.test(specifier) &&
            !isBuiltin(specifier) &&
            !specifier.startsWith('@tanstack/'),
          message + ' 基礎 UI 不可依賴資料、路由或平台 SDK',
        )
      if (layer === 'app' || layer === 'shadcn')
        assert.ok(
          !/^@tanstack\/(?:react-router|router-core)(?:\/|$)/.test(specifier),
          message + ' App 必須透過 Props 或插槽取得路由資料與導航',
        )
      const typeOnly = Boolean(ref.typeOnly)
      const staticRuntime = !typeOnly && ref.kind !== 'ImportExpression' && !ref.glob
      if (
        /^@line\/bot-sdk(?:\/|$)/.test(specifier) &&
        !(typeOnly && source === 'infrastructure/integrations/line/messaging/rich-menu/grid.ts')
      )
        restrictedBrowserImports.set(file, message)
      const firebase = source.startsWith('infrastructure/integrations/firebase/')
      if (firebase && source.includes('/client/'))
        assert.ok(!specifier.startsWith('firebase-admin'), message)
      if (firebase && /\/(?:server|admin)\//.test(source) && !typeOnly)
        assert.ok(!specifier.startsWith('firebase/'), message)
      if (layer === 'contexts' || layer === 'core')
        assert.ok(
          !providerSdk.test(specifier) &&
            !specifier.startsWith('@tanstack/') &&
            !isBuiltin(specifier),
          message,
        )
      if (/^(?:firebase\/app|firebase-admin(?:\/(?:app|auth|storage))?)$/.test(specifier))
        assert.ok(
          source.startsWith('infrastructure/integrations/firebase/'),
          message + ' Admin Auth／Storage 屬於 Firebase Integration',
        )
      if (!typeOnly && browserSource(source))
        assert.ok(
          !/^(?:firebase-admin|@line\/bot-sdk|@tanstack\/react-start\/server)(?:\/|$)/.test(
            specifier,
          ),
          message,
        )
      if (!specifier.startsWith('.') && !specifier.startsWith('@/') && !isAbsolute(specifier)) {
        if (layer === 'core')
          assert.ok(
            specifier === 'valibot' && source === 'core/resource/input.ts',
            message + ' Core 外部依賴須符合白名單',
          )
        assert.ok(
          isBuiltin(specifier) || findPackageJSON(specifier, pathToFileURL(file)),
          '無法解析 ' + message,
        )
        if (staticRuntime) staticImports.add('package:' + specifier)
        continue
      }
      const target = specifier.startsWith('@/')
        ? resolve(src, specifier.slice(2))
        : resolve(dirname(file), specifier)
      const targetName = localName(target)
      if (targetName.startsWith(i18nGenerated)) {
        checkI18nEdge(source, targetName, message)
        assert.ok(
          existsSync(target) && existsSync(target.replace(/\.js$/, '.d.ts')),
          '未產生 i18n 模組：' + message,
        )
        if (staticRuntime) staticImports.add('generated:' + targetName)
        continue
      }
      const destination = referencedModule(target, (candidate) => modules.has(candidate))
      if (!destination) {
        const asset = /\.(?:css|json|svg|png|webp|woff2)$/.test(target) && existsSync(target)
        const mock =
          ref.kind === 'ImportExpression' &&
          (source === 'infrastructure/integrations/line/mini-app/initialize.ts' ||
            source === 'app/features/iam/authorization/mini-app-access.tsx' ||
            source === 'app/features/iam/identity/mini-app-session.ts') &&
          content.includes('__FIREBASE_LOCAL__') &&
          relative(src, target).startsWith('../mocks/') &&
          Boolean(referencedModule(target, existsSync))
        assert.ok(asset || mock, '無法解析 ' + message)
        if (asset && localName(target).startsWith('contexts/'))
          assert.fail(message + ' 跨模組私有資產匯入')
        continue
      }
      assert.ok(production(destination), message + ' 生產程式不可匯入測試')
      const destinationName = localName(destination)
      if (
        !typeOnly &&
        destinationName === 'infrastructure/integrations/line/messaging/client.server.ts'
      )
        assert.ok(
          source.startsWith('infrastructure/integrations/line/messaging/rich-menu/'),
          message +
            ' LINE runtime 必須使用 bounded runtime-client；原生 SDK client 僅保留管理發布入口',
        )
      // TanStack emits a router type augmentation alongside its generated routes.
      if (
        source === generatedRouteTree &&
        typeOnly &&
        /^(?:router\.tsx|start\.ts)$/.test(destinationName)
      )
        continue
      imports.add(destination)
      if (!typeOnly) runtimeImports.add(destination)
      if (staticRuntime) staticImports.add(destination)
      if (includeView)
        dependencies.push({
          source: pathOf(file),
          target: pathOf(destination),
          kind: ref.kind,
          ...(typeOnly && { typeOnly }),
          line: lineAt(ref.start ?? 0),
        })
      checkLayerEdge(source, destinationName, message, typeOnly)
    }
  }
  for (const [route, entry] of httpEntries)
    assert.ok(
      [...apiRoutes].some(([file, id]) => id === route && edges.get(file)?.has(entry)),
      'HTTP 路由 ' + route + ' 未接入 ' + pathOf(entry),
    )
  // RPC 在框架轉換後終止瀏覽器的依賴鏈；其他共享模組均須追查實際的執行期匯入。
  const reachable = new Set(
    [...runtimeEdges.keys()].filter((file) => browserSource(localName(file))),
  )
  for (const file of reachable) {
    if (/^routes\/functions\/.+\.functions\.ts$/.test(localName(file))) continue
    assert.ok(!serverModule.test(file), localName(file) + ' 不可由瀏覽器間接載入')
    assert.ok(
      !restrictedBrowserImports.has(file),
      restrictedBrowserImports.get(file) + ' 瀏覽器可達的 Bot SDK 引用未登記',
    )
    for (const child of runtimeEdges.get(file) ?? []) reachable.add(child)
  }
  for (const path of Object.keys(legacyTransactions))
    assert.ok(
      checkedTransactions.has(path),
      '已移除 Bootstrap 交易路徑，須同步移除遷移基線：' + path,
    )
  if (requireLayout) {
    const transport = (file: string) =>
      /^routes\/functions\/.+\.functions\.ts$/.test(localName(file))
    const sessionForbidden = (file: string) => {
      const name = file.startsWith('package:') ? file : localName(file)
      return (
        /^(?:package:firebase\/firestore|package:@tanstack\/(?:react-db|db|react-form|form-core)|package:react-day-picker)(?:\/|$)/.test(
          name,
        ) ||
        /^(?:app\/features\/repository\/(?:issue-template\/|issue\/issue-template|repository\/(?:repository-directory|repository-creation-dialog))|app\/features\/account\/achievement\/|app\/features\/conversation\/conversation\/(?:conversation-calendar|digest-settings)|infrastructure\/integrations\/firebase\/client\/firestore\/)/.test(
          name,
        )
      )
    }
    for (const [entry, forbidden] of [
      [
        'app/layouts/workspace/workspace-entry.tsx',
        (file: string) =>
          sessionForbidden(file) || localName(file) === 'app/layouts/workspace/workspace-shell.tsx',
      ],
      ['app/layouts/workspace/workspace-shell.tsx', sessionForbidden],
    ] as const) {
      const path = loadingBoundaryViolation(resolve(src, entry), staticEdges, forbidden, transport)
      assert.ok(
        !path,
        'Loading boundary crossed: ' +
          path?.map((file) => (file.startsWith('package:') ? file : localName(file))).join(' → '),
      )
    }
  }
  checkModuleCycles(edges)
  // 跨域契約核對到具名消費者，避免公開 barrel 意外授權整個 Context。
  const mappingPath = resolve(root, 'context-mapping.json')
  const consumers: Record<string, string[]> = existsSync(mappingPath)
    ? JSON.parse(readFileSync(mappingPath, 'utf8'))
    : {}
  const observedConsumers = new Set<string>()
  const contextEdges = new Map(contextNames.map((name) => [name, new Set<string>()]))
  for (const [file, imports] of edges) {
    const [from, owner] = localName(file).split('/')
    if (from !== 'contexts') continue
    for (const dependency of imports) {
      const [to, target] = localName(dependency).split('/')
      if (to === 'contexts' && owner !== target) {
        const consumer = relative(root, file).split(sep).join('/')
        assert.ok(consumers[consumer]?.includes(target), consumer + ' 未登記跨域契約 ' + target)
        observedConsumers.add(consumer + ' → ' + target)
        contextEdges.get(owner)?.add(target)
      }
    }
  }
  // A removed import must also retire its allowance so a future import gets reviewed.
  for (const [consumer, targets] of Object.entries(consumers))
    for (const target of targets) {
      const edge = consumer + ' → ' + target
      assert.ok(observedConsumers.has(edge), '未使用的跨域契約登記 ' + edge)
    }
  checkModuleCycles(contextEdges)
  return {
    contexts: contextNames.length,
    count: files.length,
    view: {
      directed: true,
      nodes,
      dependencies,
      persistence,
      collections: [...ownedCollections]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([collection, owner]) => ({
          collection,
          owner,
          source: pathOf(resolve(root, owner, 'firestore-collections.json')),
        })),
    },
  }
}

if (import.meta.main) {
  const includeView = process.argv[2] === '--view'
  const providedRoot = process.argv[includeView ? 3 : 2]
  const root = resolve(providedRoot ?? 'src/contexts')
  const { contexts, count, view } = verifyArchitecture(root, includeView, !providedRoot)
  checkPublicDeclarations(root)
  if (includeView) console.log(JSON.stringify(view, null, 2))
  else console.log('已檢查 ' + contexts + ' 個上下文、' + count + ' 個 TypeScript 檔案')
}
