import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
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
import { API, SignatureKind, SymbolFlags } from 'typescript/sync'
import type { Symbol as TsSymbol, Type } from 'typescript/sync'
import type { Node } from 'typescript/ast'
import {
  isCallExpression,
  isElementAccessExpression,
  isFunctionTypeNode,
  isIdentifier,
  isMethodSignatureDeclaration,
  isNewExpression,
  isParenthesizedTypeNode,
  isPropertyAccessExpression,
  isTaggedTemplateExpression,
  isUnionTypeNode,
} from 'typescript/ast/is'
import { parseUsername } from '../../src/core/resource/namespace.ts'
import {
  checkContextDiagram,
  checkContextMaps,
  checkImportDiagrams,
  collectionOwners,
  literalQueryKeys,
  overviewNode,
  sourceDocuments,
} from './context-boundaries.ts'
import { checkFirestoreIndex, firestoreIndexes } from './firestore-indexes.ts'
import type { Clause } from './firestore-indexes.ts'
import { checkInstructionChains } from './instruction-chain.ts'
import { checkDiagramCatalog } from '../../scripts/verify/diagram-catalog.ts'
import {
  checkContextCycles,
  isNamedReexportsOnly,
  loadingBoundaryViolation,
  references,
} from './module-graph.ts'

type Call = {
  line: number
  package?: string
  api?: string
  routeId?: string
  query?: Array<Clause>
  resourcePath?: Array<string | null>
}

type FirestoreReceiver = {
  kind: 'store' | 'collection' | 'document' | 'query' | 'transaction' | 'batch' | 'handles'
  query?: Array<Clause>
  path?: Array<string | null>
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
  consequent?: Expression
  alternate?: Expression
  callee?: Expression
  object?: Expression
  property?: Expression
  properties?: Array<{ key?: Expression; value?: Expression; computed?: boolean }>
  computed?: boolean
  params?: Array<Expression>
  arguments?: Array<Expression>
  typeAnnotation?: { typeAnnotation?: Expression }
  typeName?: Expression
  typeArguments?: { params?: Array<Expression> }
  exprName?: Expression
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
  'select',
  'count',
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
  ['query', new Set([...queryMethods, 'get', 'onSnapshot'])],
  ['transaction', new Set(['get', 'getAll', 'set', 'create', 'update', 'delete'])],
  ['batch', new Set(['set', 'create', 'update', 'delete', 'commit'])],
])

function literalArguments(node: Expression) {
  return (node.arguments ?? []).map((argument) =>
    argument.type === 'Literal' && typeof argument.value === 'string' ? argument.value : null,
  )
}

function splitResourcePath(path: string | null): Array<string | null> {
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

// Public re-exports retain the same native handles and migration limits as direct imports.
const firestoreExecutorModule = /(?:^|\/)firebase-admin\/firestore\/unit-of-work\.server(?:\.ts)?$/
const firestoreEntry = /(?:^|\/)(?:infrastructure\/index|firebase-admin\/index)\.server(?:\.ts)?$/
const firestoreProviderModule = /(?:^|\/)firebase-admin\/firestore\/firestore\.server(?:\.ts)?$/

export function scanSdkCalls(result: ReturnType<typeof parseSync>, source: string): Array<Call> {
  const lineAt = sourceLines(source)
  const aliases = new Map<string, { package: string; api: string }>()
  const firestoreTypes = new Map<string, FirestoreReceiver['kind']>()
  const firestoreProviders = new Set<string>()
  for (const declaration of result.module.staticImports) {
    for (const entry of declaration.entries) {
      const api = entry.importName.name ?? entry.importName.kind
      const specifier = declaration.moduleRequest.value
      if (!entry.isType) aliases.set(entry.localName.value, { package: specifier, api })
      if (
        api === 'adminFirestore' &&
        (firestoreEntry.test(specifier) || firestoreProviderModule.test(specifier))
      )
        firestoreProviders.add(entry.localName.value)
      if (specifier === 'firebase-admin/firestore') {
        const kind = firestoreReceivers.get(api)
        if (kind) firestoreTypes.set(entry.localName.value, kind)
      }
    }
  }
  const calls: Array<Call> = []
  type Receivers = Map<string, FirestoreReceiver | undefined>

  function firebaseType(node?: Expression): FirestoreReceiver | undefined {
    const annotation = node?.typeAnnotation?.typeAnnotation
    const name = annotation?.typeName?.name
    const kind = name && firestoreTypes.get(name)
    if (kind) return { kind }
    // ReturnType of a named Admin provider is the same native Firestore handle,
    // including when the provider is imported for types only.
    const target = annotation?.typeArguments?.params?.[0]
    if (
      name === 'ReturnType' &&
      target?.type === 'TSTypeQuery' &&
      target.exprName?.name &&
      firestoreProviders.has(target.exprName.name)
    )
      return { kind: 'store' }
  }

  /** Recognize both member syntax and literal computed member syntax, not arbitrary dynamic keys. */
  function memberName(node?: Expression) {
    return node?.computed
      ? typeof node.property?.value === 'string'
        ? node.property.value
        : undefined
      : node?.property?.name
  }

  /** Resolve the named Firebase Admin provider without hiding its native SDK calls. */
  function callBinding(callee: Expression | undefined, scope: Receivers) {
    if (callee?.name && !scope.has(callee.name)) return aliases.get(callee.name)
    const api = memberName(callee)
    const object = callee?.object
    const name = object?.name
    const namespace = name && !scope.has(name) ? aliases.get(name) : undefined
    if (api && namespace?.api === 'NamespaceObject') return { package: namespace.package, api }
    if (api && namespace?.api === 'firebaseAdmin' && firestoreEntry.test(namespace.package))
      return { package: namespace.package, api }
    const owner = object?.object?.name
    const root = owner && !scope.has(owner) ? aliases.get(owner) : undefined
    if (
      api &&
      memberName(object) === 'firebaseAdmin' &&
      root?.api === 'NamespaceObject' &&
      firestoreEntry.test(root.package)
    )
      return { package: root.package, api }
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
    // Include the filtered path of an optional predicate: member ? q.where(...) : q.
    if (
      expression.type === 'ConditionalExpression' &&
      expression.alternate?.name &&
      expression.consequent?.callee?.object?.name === expression.alternate.name &&
      memberName(expression.consequent.callee) === 'where'
    )
      return expressionReceiver(expression.consequent, scope)
    if (
      expression.type === 'MemberExpression' &&
      expressionReceiver(expression.object, scope)?.kind === 'handles'
    )
      return transactionMember(memberName(expression))
    if (expression.type === 'NewExpression' && expression.callee?.name) {
      if (
        aliases.get(expression.callee.name)?.package === 'firebase-admin/firestore' &&
        firestoreTypes.get(expression.callee.name) === 'store'
      )
        return { kind: 'store' }
    }
    if (expression.type !== 'CallExpression') return undefined
    const callee = expression.callee
    {
      const binding = callBinding(callee, scope)
      if (
        binding?.api === 'firestoreTransaction' &&
        (firestoreEntry.test(binding.package) ||
          /(?:^|\/)firebase-admin\/firestore\/transaction-scope\.server(?:\.ts)?$/.test(
            binding.package,
          ))
      )
        return { kind: 'handles' }
      if (
        (binding?.package === 'firebase-admin/firestore' && binding.api === 'getFirestore') ||
        (binding?.api === 'adminFirestore' &&
          (firestoreEntry.test(binding.package) || firestoreProviderModule.test(binding.package)))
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
    if ((receiver.kind === 'query' || receiver.kind === 'collection') && queryMethods.has(method)) {
      const query = [...(receiver.query ?? [])]
      if (method === 'where' || method === 'orderBy') {
        const field = expression.arguments?.[0]
        const documentId = field?.callee?.property?.name === 'documentId'
        const mode = method === 'orderBy' && args.length === 1 ? 'asc' : args[1]
        query.push({ method, field: documentId ? '__name__' : args[0], mode })
      }
      return { kind: 'query', path: receiver.path, query }
    }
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
        const key = property.key
        const name =
          key?.type === 'Literal' && typeof key.value === 'string'
            ? key.value
            : !property.computed
              ? key?.name
              : undefined
        if (property.value?.name)
          scope.set(property.value.name, handles ? transactionMember(name) : undefined)
      }
    }

    // Track incremental filters only on the same receiver, without changing path ownership.
    if (
      node.type === 'AssignmentExpression' &&
      node.left?.name &&
      node.right?.callee?.object?.name === node.left.name
    ) {
      const current = scope.get(node.left.name)
      const next = expressionReceiver(node.right, scope)
      if (current && next?.query) scope.set(node.left.name, { ...current, query: next.query })
    }

    let transactionArgument = -1
    if (node.type === 'CallExpression' || node.type === 'JSXOpeningElement') {
      const callee = node.callee ?? (node.name as Expression | undefined)
      const name = callee?.name ?? memberName(callee)
      const receiver = expressionReceiver(callee?.object, scope)
      const firestore = receiver && name && firestoreMethods.get(receiver.kind)?.has(name)
      const alias =
        callBinding(callee, scope) ??
        (firestore ? { package: 'firebase-admin/firestore', api: name } : undefined)
      if (firestore && name === 'runTransaction') transactionArgument = 0
      // The canonical native executor takes the database first and callback second.
      // Preserve resource-path ownership checks when an Adapter migrates from the SDK call.
      if (alias?.api === 'runFirestoreTransaction' && firestoreExecutorModule.test(alias.package))
        transactionArgument = 1
      if (name && callee?.start !== undefined && alias) {
        const path = firestore
          ? (expressionReceiver(node, scope)?.path ??
            receiver.path ??
            ((receiver.kind === 'transaction' || receiver.kind === 'batch') && name !== 'commit'
              ? expressionReceiver(node.arguments?.[0], scope)?.path
              : undefined))
          : undefined
        const read =
          firestore && (name === 'get' || name === 'onSnapshot')
            ? receiver.kind === 'transaction'
              ? expressionReceiver(node.arguments?.[0], scope)
              : receiver
            : undefined
        calls.push({
          ...(read?.query && { query: read.query }),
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
  /^(?:firebase(?:-admin)?|@google-cloud\/[^/]+|google-auth-library|@vercel\/oidc|@line\/(?:bot-sdk|liff)|grammy)(?:\/|$)/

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
        /^src\/(?:contexts|core)\//.test(path),
        '公開簽章只可引用 Context 與 Core 的本地宣告：' + path,
      )
      const parsed = parseSync(file, readFileSync(file, 'utf8'))
      if (parsed.errors.length) throw parsed.errors
      for (const ref of references(parsed.program)) {
        const specifier = (ref as { value?: unknown } | null)?.value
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

// Register the migration boundaries without granting SDK or storage privileges.
const adapterDirectories = [
  'adapters',
  'adapters/in',
  'adapters/in/line',
  'adapters/in/telegram',
  'adapters/out',
  'adapters/out/persistence',
  'adapters/out/integrations',
  'adapters/out/messaging',
]

const sourceOwners = new Set([
  'adapters',
  'app',
  'routes',
  'bootstrap',
  'contexts',
  'infrastructure',
  'core',
  'environments',
  'shadcn',
])

const requiredDirectories = [
  ...adapterDirectories,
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
  'core/query',
  'core/event',
  'core/identity',
  'core/authorization',
  'core/transaction',
  'core/resource',
  'contexts',
  'contexts/iam',
  'contexts/repository',
  'contexts/project',
  'contexts/resource',
  'infrastructure',
  'infrastructure/persistence',
  'infrastructure/messaging',
  'infrastructure/messaging/event-bus',
  'infrastructure/messaging/command-bus',
  'infrastructure/execution',
  'infrastructure/http',
  'infrastructure/integrations',
  'infrastructure/integrations/firebase',
  'infrastructure/integrations/firebase-admin',
  'infrastructure/integrations/line',
  'infrastructure/integrations/telegram',
  'shadcn',
]

const contextEntry = /^contracts\/(?:index|client|application|persistence|operations\/.+)\.ts$/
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
    source.startsWith('app/') || source === 'router.tsx' || source === 'routes/__root.tsx',
    message + ' i18n 僅屬於呈現層',
  )
}

function browserSource(path: string) {
  return path.startsWith('app/') || browserModule.test(path) || path === 'routes/__root.tsx'
}

// The cruiser owns resolved module dependency rules. Keep explicit-type and
// generated i18n semantics in the AST, which has the original import syntax.
function checkSourceEnvironment(
  source: string,
  target: string,
  message: string,
  typeOnly: boolean,
) {
  if (target.startsWith('app/i18n/')) {
    checkI18nEdge(source, target, message)
    return
  }
  if (source.startsWith('app/i18n/')) assert.fail(message + ' i18n 不可依賴業務或其他呈現模組')
  if (!typeOnly && browserSource(source))
    assert.ok(!serverModule.test(target), message + ' 瀏覽器不得匯入 Server')
  if (!typeOnly && serverModule.test(source))
    assert.ok(!browserModule.test(target), message + ' Server 不得匯入瀏覽器實作')
}

type DependencyCruiseReport = {
  modules: Array<{
    source: string
    dependencies: Array<{ module: string; resolved: string; couldNotResolve: boolean }>
  }>
  summary: {
    advisedExitCode: number
    violations: Array<{ from: string; to: string; rule: { name: string } }>
  }
}

/** Resolve authored imports once using the standard tool. AST checks consume
 * the same graph while preserving original syntax, positions and type-only intent.
 */
function cruiseDependencies(root: string) {
  const result = spawnSync(
    process.execPath,
    [
      fileURLToPath(
        new URL(
          '../../node_modules/dependency-cruiser/bin/dependency-cruiser.mjs',
          import.meta.url,
        ),
      ),
      '--config',
      fileURLToPath(new URL('../../.dependency-cruiser.mjs', import.meta.url)),
      '--output-type',
      'json',
      'src',
    ],
    { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
  )
  if (result.error) throw result.error
  assert.ok(result.status === 0 && result.stdout, 'dependency-cruiser 執行失敗：' + result.stderr)
  const report = JSON.parse(result.stdout) as DependencyCruiseReport
  return {
    modules: new Map(
      report.modules.map(({ source, dependencies }) => [
        source,
        new Map(
          dependencies
            .filter((edge) => !edge.couldNotResolve)
            .map(({ module, resolved }) => [module, resolved]),
        ),
      ]),
    ),
    summary: report.summary,
  }
}

function checkCoreEffects(value: unknown, location: string) {
  if (!value || typeof value !== 'object') return
  const node = value as Expression
  const callee = node.callee
  if (node.type === 'CallExpression' || node.type === 'NewExpression') {
    const member = callee?.computed ? callee.property?.value : callee?.property?.name
    const api =
      callee?.name ??
      (callee?.object?.name && typeof member === 'string' && `${callee.object.name}.${member}`)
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
    const storage = node.callee?.object
    const receiver = storage?.name ?? storage?.property?.name
    assert.ok(
      receiver !== 'localStorage' && receiver !== 'sessionStorage',
      location + ' → 瀏覽器儲存應由具名 Feature 管理',
    )
    if (location.startsWith('app/pages/') || location.startsWith('app/widgets/'))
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
const transactionExecutor =
  'infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'

/** The SDK callback owns the attempt. Composition can select its mode, never rebind its scope. */
export function checkTransactionBoundary(source: string, calls: ReadonlyArray<Call>) {
  for (const call of calls) {
    const location = source + ':' + call.line
    if (call.package === 'firebase-admin/firestore' && call.api === 'runTransaction')
      assert.equal(source, transactionExecutor, location + ' 原生交易應由共用 UnitOfWork 執行')
    if (call.api === 'runFirestoreTransaction' && firestoreExecutorModule.test(call.package ?? ''))
      assert.ok(
        source.startsWith('infrastructure/'),
        location +
          ' Native executor belongs to Infrastructure; use UnitOfWork/readFirestoreSnapshot',
      )
    if (
      (call.api === 'withFirestoreTransactionScope' || call.api === 'withFirestoreAttemptScope') &&
      (firestoreEntry.test(call.package ?? '') ||
        /(?:^|\/)firebase-admin\/firestore\/transaction-scope\.server(?:\.ts)?$/.test(
          call.package ?? '',
        ))
    )
      assert.ok(
        call.api === 'withFirestoreAttemptScope'
          ? source === transactionExecutor
          : source.startsWith('infrastructure/'),
        location + ' 交易範圍只由 Infrastructure 執行器建立，Adapter 可加入既有交易',
      )
  }
  // A native read/write is still a persistence operation when the reference
  // was supplied by another module and no literal collection can be recovered.
  if (source.startsWith('bootstrap/')) {
    for (const call of calls)
      if (
        call.package === 'firebase-admin/firestore' &&
        [
          'collection',
          'doc',
          'get',
          'getAll',
          'onSnapshot',
          'set',
          'create',
          'update',
          'delete',
          'add',
          'commit',
        ].includes(call.api ?? '')
      )
        assert.fail(source + ':' + call.line + ' 集合與文件讀寫應經來源持久化 Adapter')
    const unwrap = calls.find(
      (call) =>
        call.api === 'firestoreTransaction' &&
        (firestoreEntry.test(call.package ?? '') ||
          /firebase-admin\/firestore\/transaction-scope\.server(?:\.ts)?$/.test(
            call.package ?? '',
          )),
    )
    if (unwrap)
      assert.fail(source + ':' + unwrap.line + ' Bootstrap 只傳遞 opaque TransactionScope')
  }
}

type CompositionModule = { destination: string; message: string; untyped: boolean }

// Transactions and Domain execution can both cross a legal import via re-exports or
// inferred types. Follow declaration origins rather than the local spelling.
function checkCompositionBoundaries(
  src: string,
  files: ReadonlyArray<string>,
  moduleReferences: ReadonlyArray<CompositionModule>,
) {
  if (!files.length) return
  const projectConfig = resolve(src, '../tsconfig.json')
  const config = existsSync(projectConfig)
    ? projectConfig
    : resolve(src, '../tsconfig.dependency-cruiser.json')
  const api = new API()
  try {
    using snapshot = api.createSnapshot({ openProjects: [config] })
    const project = snapshot.getConfiguredProject(config)
    assert.ok(project, '無法載入組裝邊界的 TypeScript 專案')
    const { program, checker } = project
    function domainSource(path?: string) {
      if (!path) return
      const target = relative(src, path).replaceAll(sep, '/')
      if (/^contexts\/[^/]+\/domain\//.test(target)) return target
    }
    function domainCallable(type: Type) {
      // Implicit constructors have no signature declaration. Inspect the class itself.
      const symbol = type.getSymbol()
      if (symbol && symbol.flags & SymbolFlags.Class)
        return domainSource(symbol.valueDeclaration?.path)
      for (const kind of [SignatureKind.Call, SignatureKind.Construct]) {
        for (const signature of checker.getSignaturesOfType(type, kind)) {
          const origin = domainSource(signature.declaration?.path)
          if (origin) return origin
        }
      }
    }
    // Examine declared callback slots before generic substitution. A value of T may
    // be a function stored as data, e.g. Map.set(key, policy) or Promise.resolve(policy).
    function callbackSlot(type: Node): boolean {
      if (isParenthesizedTypeNode(type)) return callbackSlot(type.type)
      if (isUnionTypeNode(type)) return type.types.some(callbackSlot)
      return isFunctionTypeNode(type)
    }
    // A reference may be injected. Reject actual execution, including indirect
    // invocations whose resolved signature belongs to Function or Reflect.
    function invokedDomain(node: Node) {
      if (!isCallExpression(node) && !isNewExpression(node) && !isTaggedTemplateExpression(node))
        return
      const signature = checker.getResolvedSignature(node).declaration
      if (!signature) {
        if (isNewExpression(node)) return domainCallable(checker.getTypeAtLocation(node.expression))
        return
      }
      const path = signature.path
      const origin = domainSource(path)
      if (origin || !isCallExpression(node)) return origin
      if (!/\/lib\.es[\w.]+\.d\.ts$/.test(path)) return
      const callee = node.expression
      if (node.arguments.length) {
        const decl = signature.resolve()
        if (decl && isMethodSignatureDeclaration(decl)) {
          for (const [index, argument] of node.arguments.entries()) {
            const parameter = decl.parameters[index]?.type
            if (!parameter || !callbackSlot(parameter)) continue
            const callback = domainCallable(checker.getTypeAtLocation(argument))
            if (callback) return callback
          }
        }
      }
      const method = checker.getTypeAtLocation(callee).getSymbol()?.name
      if (
        path.endsWith('lib.es2015.reflect.d.ts') &&
        (method === 'apply' || method === 'construct')
      ) {
        if (node.arguments.length)
          return domainCallable(checker.getTypeAtLocation(node.arguments[0]))
      } else if (
        (method === 'call' || method === 'apply') &&
        (isPropertyAccessExpression(callee) || isElementAccessExpression(callee))
      ) {
        return domainCallable(checker.getTypeAtLocation(callee.expression))
      }
    }
    function native(symbol: TsSymbol) {
      return symbol.declarations.some(
        ({ path }) =>
          path.endsWith('/firebase-admin/firestore/transaction-scope.server.ts') ||
          (symbol.name === 'runFirestoreTransaction' && path.endsWith('/' + transactionExecutor)) ||
          (['Transaction', 'WriteBatch', 'runTransaction', 'batch'].includes(symbol.name) &&
            /\/node_modules\/(?:@google-cloud\/firestore|firebase-admin|@firebase\/firestore)\//.test(
              path,
            )),
      )
    }
    function exposed(symbol: TsSymbol) {
      const target = symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
      if (native(target)) return target.name
      if (target.flags & SymbolFlags.Module) {
        for (const member of checker.getExportsOfModule(target)) {
          const origin =
            member.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(member) : member
          if (native(origin)) return origin.name
        }
      }
    }
    // A wildcard re-export has no local identifier. CommonJS require() is typed as any.
    // Inspect the module already resolved by dependency-cruiser in both cases.
    for (const { destination, message, untyped } of moduleReferences) {
      const symbol = checker.getSymbolOfSourceFile(destination)
      const name = symbol && exposed(symbol)
      if (name)
        assert.fail(message + ' ' + name + ' 違反 Bootstrap 與通道只傳遞 opaque TransactionScope')
      if (symbol && untyped) {
        for (const member of checker.getExportsOfModule(symbol)) {
          const origin = domainCallable(checker.getTypeOfSymbol(member))
          if (origin)
            assert.fail(message + ' 不可經 require 取得 Domain 函式，請使用具型別匯入 ' + origin)
        }
      }
    }
    const seen = new Set<number>()
    function inspect(type: Type): string | undefined {
      if (seen.has(type.id)) return
      seen.add(type.id)
      if (type.isUnionType() || type.isIntersectionType()) {
        for (const part of type.getTypes()) {
          const match = inspect(part)
          if (match) return match
        }
      }
      const symbol = type.getSymbol()
      if (!symbol) return
      const origin = exposed(symbol)
      if (origin) return origin
      // A provider can return a renamed handle in an object passed on as a whole.
      // Inspect values, not the internal parameters of unselected adapter methods.
      if (symbol.name === '__object' || symbol.name === '__type') {
        const fields = checker.getPropertiesOfType(type)
        if (!fields.length) return
        for (const field of checker.getTypeOfSymbol(fields)) {
          const match = inspect(field)
          if (match) return match
        }
      }
    }
    for (const file of files) {
      const source = program.getSourceFile(file)
      assert.ok(
        source && source.text === readFileSync(file, 'utf8'),
        '未載入現行組裝或通道來源：' + file,
      )
      const line = sourceLines(source.text)
      const nodes: Array<Node> = []
      function visit(node: Node) {
        const domain = invokedDomain(node)
        if (domain) {
          const location = relative(src, file) + ':' + line(node.getStart(source))
          assert.fail(location + ' 組裝或通道不可直接執行 Domain，請由來源用例呼叫 ' + domain)
        }
        if (isIdentifier(node) || isCallExpression(node) || isElementAccessExpression(node))
          nodes.push(node)
        node.forEachChild(visit)
      }
      visit(source)
      // Batch by file to avoid one compiler round trip per occurrence.
      const types = checker.getTypeAtLocation(nodes)
      for (const [index, type] of types.entries()) {
        const name = inspect(type)
        if (name) {
          const location: string = relative(src, file) + ':' + line(nodes[index].getStart(source))
          assert.fail(
            location + ' ' + name + ' 違反 Bootstrap 與通道只傳遞 opaque TransactionScope',
          )
        }
      }
    }
  } finally {
    api.close()
  }
}

function verifyArchitecture(root: string, includeView: boolean, requireLayout: boolean) {
  const src = resolve(root, '..')
  const indexes = requireLayout ? firestoreIndexes(resolve(src, '..')) : undefined
  const pathOf = (file: string) => relative(resolve(src, '..'), file).replaceAll(sep, '/')
  const localName = (file: string) => relative(src, file).replaceAll(sep, '/')
  assert.ok(!existsSync(resolve(src, 'app', 'routes')), '不得建立獨立頁面路由目錄')
  const contextNames = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
  if (requireLayout) {
    const governed = new Set([
      ...sourceOwners,
      ...adapterDirectories,
      ...contextNames.map((name) => 'contexts/' + name),
    ])
    checkInstructionChains(
      resolve(src, '..'),
      Array.from(governed, (dir) => 'src/' + dir),
    )
    checkDiagramCatalog(resolve(src, '..'))
    for (const dir of requiredDirectories)
      assert.ok(
        statSync(resolve(src, dir), { throwIfNoEntry: false })?.isDirectory(),
        '缺少架構目錄 ' + dir,
      )
    for (const entry of ['bootstrap/index.server.ts', generatedRouteTree, 'router.tsx', 'start.ts'])
      assert.ok(existsSync(resolve(src, entry)), '缺少架構入口 ' + entry)
    checkContextMaps(root, contextNames)
  }
  for (const entry of readdirSync(src, { withFileTypes: true }))
    if (entry.isDirectory())
      assert.ok(sourceOwners.has(entry.name), '原始碼缺少架構所有者：' + entry.name)
  for (const name of contextNames) {
    for (const document of sourceDocuments) {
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
  // Published feature keys survive a Context transfer (e.g. account → IAM).
  const queryOwners = new Set(contextNames)
  for (const file of files) {
    const feature = /^app\/features\/([^/]+)\/query-keys\.ts$/.exec(localName(file))
    if (feature) queryOwners.add(feature[1])
  }
  const modules = new Set(files)
  const graph = cruiseDependencies(resolve(src, '..'))
  const production = (file: string) => !/(?:^|\/)tests\/|\.test\.[^.]+$/.test(localName(file))
  const ownedCollections = collectionOwners(root, contextNames, (file) =>
    readFileSync(file, 'utf8'),
  )
  const edges = new Map<string, Set<string>>()
  const runtimeEdges = new Map<string, Set<string>>()
  const staticEdges = new Map<string, Set<string>>()
  const restrictedBrowserImports = new Map<string, string>()
  const compositionModules: Array<CompositionModule> = []
  const domainDefinitions = new Set<string>()
  const httpEntries = new Map<string, string>()
  const apiRoutes = new Map<string, string>()
  const uiRoutes = new Map<string, string>()
  const nodes = []
  const dependencies = []
  const persistence = []
  for (const file of files) {
    if (!production(file)) continue
    const source = localName(file)
    const resolvedImports = graph.modules.get(pathOf(file))
    assert.ok(resolvedImports, 'dependency-cruiser 未掃描模組：' + source)
    const [layer, area, group, capability] = source.split('/')
    if (layer === 'adapters')
      assert.match(source, /^adapters\/(in|out)\//, source + ' Adapter 須明確區分 in 或 out')
    const pageRoute =
      (layer === 'app' && ['pages', 'layouts'].includes(area)) || source === 'routes/__root.tsx'
    const presentationOnly = pageRoute || (layer === 'app' && area === 'widgets')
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
        !/(?:^|\/)[_${]|\/(?:page|index|route)\.tsx?$|\.[^/]+\.[cm]?tsx?$/.test(source),
        source + ' 頁面路徑須以業務語意命名',
      )
      if (source.endsWith('.tsx'))
        assert.match(
          source,
          /\/[a-z][a-z-]*-(?:page|overview|route|navigation|content)\.tsx$/,
          source + ' 頁面缺少具名檔案',
        )
    }
    if (layer === 'app' && !pageRoute)
      assert.doesNotMatch(
        content,
        /['"\x60]\/_mini-app(?:[/'"\x60])/,
        source + ' App 不可引用 Route ID',
      )
    if (
      (layer === 'app' && ['widgets', 'workflows'].includes(area) && capability === 'index.ts') ||
      /^(?:bootstrap\/(?:operations\/[^/]+\/)?index\.server|infrastructure\/index\.(?:browser|server))\.ts$/.test(
        source,
      )
    )
      assert.ok(isNamedReexportsOnly(parsed.program), source + ' 組合入口須以具名再匯出公開契約')
    if (layer === 'routes')
      assert.ok(
        source === 'routes/__root.tsx' || area === 'api' || area === 'functions',
        source + ' 頁面路由須置於具名 Page 或 Layout',
      )
    if (layer === 'routes' && area === 'api' && group !== 'handlers')
      assert.match(
        source,
        /^routes\/api\/(?:[^/.]+\/)*(?:route|index|-[a-z][\w-]*)\.tsx?$/,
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
    if (presentationOnly) checkPresentationCalls(parsed.program, source)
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
    if (indexes)
      for (const call of calls) {
        const collection = call.resourcePath?.at(-1)
        if (collection && call.query)
          checkFirestoreIndex(indexes, collection, call.query, source + ':' + call.line)
      }
    if (requireLayout && pageRoute && source.endsWith('-route.tsx'))
      assert.ok(
        calls.some(
          (call) => call.package === '@tanstack/react-router' && call.api === 'createFileRoute',
        ),
        source + ' 須宣告原生 File Route',
      )
    checkTransactionBoundary(source, calls)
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
          (pageRoute || (layer === 'routes' && area === 'api' && group !== 'handlers')) &&
            !/\/-[^/]+\.tsx?$/.test(source),
          location + ' 請在正式 File Route 宣告路由',
        )
        assert.equal(
          call.routeId?.startsWith('/api/'),
          !pageRoute,
          location + ' HTTP 與頁面 Route ID 必須符合掛載邊界',
        )
        assert.ok(call.routeId, location + ' Route ID 必須為具名常值')
        if (call.routeId.startsWith('/api/')) apiRoutes.set(file, call.routeId)
        else {
          assert.ok(![...uiRoutes.values()].includes(call.routeId), location + ' Route ID 重複')
          uiRoutes.set(file, call.routeId)
        }
      }
      if (!['firebase-admin/firestore', 'firebase/firestore'].includes(call.package ?? '')) continue
      if (includeView) persistence.push({ source: pathOf(file), ...call })
      const collection = call.resourcePath?.[0]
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
          owner === current || !queryOwners.has(owner),
          source + ':' + lineAt(start) + ' 須使用 ' + owner + ' 公開的 Query Key',
        )
      }
    }
    if (includeView)
      nodes.push({
        id: pathOf(file),
        ...(requireLayout && { overviewNode: overviewNode(source) }),
        owner: layer === 'contexts' ? area : layer,
        layer: layer === 'contexts' ? group : area || 'framework',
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
      const message =
        source +
        ':' +
        lineAt(ref.start ?? 0) +
        ' → ' +
        (typeof ref.value === 'string' ? ref.value : '動態路徑')
      assert.ok(typeof ref.value === 'string' && !ref.glob, message)
      const specifier = ref.value.split('?')[0]
      // 型別與轉匯出也會暴露平台契約，因此一起檢查 SDK 所有權。
      if (/^@line\/(?:bot-sdk|liff)(?:\/|$)/.test(specifier))
        assert.ok(
          source.startsWith('infrastructure/integrations/line/'),
          message + ' LINE SDK 屬於 LINE Integration',
        )
      if (/^grammy(?:\/|$)/.test(specifier))
        assert.ok(
          source.startsWith('infrastructure/integrations/telegram/') && serverModule.test(source),
          message + ' grammY SDK 屬於 Telegram Server Integration',
        )
      if (/^app\/features\/[^/]+\/query-keys\.ts$/.test(source))
        assert.ok(ref.typeOnly, message + ' 查詢鍵公開契約不可依賴執行期模組')
      if (presentationOnly) {
        const miniAppProvider =
          source === 'app/layouts/mini-app/mini-app-shell.tsx' &&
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
          miniAppProvider ||
            !/^@tanstack\/(?:react-)?(?:query|db|form)(?:-core)?(?:\/|$)/.test(specifier),
          message + ' 頁面、版型、路由與 Widget 須透過 Feature 或 Workflow 管理資料互動',
        )
      }
      if (layer === 'shadcn')
        assert.ok(
          !providerSdk.test(specifier) &&
            !isBuiltin(specifier) &&
            !specifier.startsWith('@tanstack/'),
          message + ' 基礎 UI 不可依賴資料、路由或平台 SDK',
        )
      if ((layer === 'app' && !pageRoute) || layer === 'shadcn')
        assert.ok(
          !/^@tanstack\/(?:react-router|router-core)(?:\/|$)/.test(specifier),
          message + ' App 必須透過 Props 或插槽取得路由資料與導航',
        )
      const typeOnly = Boolean(ref.typeOnly)
      const staticRuntime = !typeOnly && ref.kind !== 'ImportExpression' && !ref.glob
      if (
        /^(?:@line\/bot-sdk|grammy)(?:\/|$)/.test(specifier) &&
        !(typeOnly && source === 'infrastructure/integrations/line/messaging/rich-menu/grid.ts')
      )
        restrictedBrowserImports.set(file, message)
      const firebase = source.startsWith('infrastructure/integrations/firebase/')
      const firebaseAdmin = source.startsWith('infrastructure/integrations/firebase-admin/')
      if (firebase) assert.ok(!specifier.startsWith('firebase-admin'), message)
      if (firebaseAdmin && !typeOnly) assert.ok(!specifier.startsWith('firebase/'), message)
      if (layer === 'adapters')
        assert.ok(!providerSdk.test(specifier), message + ' SDK 須經既有平台入口')
      if (layer === 'contexts' || layer === 'core')
        assert.ok(
          !providerSdk.test(specifier) &&
            !specifier.startsWith('@tanstack/') &&
            !isBuiltin(specifier),
          message,
        )
      if (/^(?:firebase\/app|firebase-admin(?:\/(?:app|auth|storage))?)$/.test(specifier))
        assert.ok(
          specifier === 'firebase/app' ? firebase : firebaseAdmin,
          message + ' Firebase Web SDK 與 Admin SDK 屬於各自 Integration',
        )
      if (!typeOnly && browserSource(source))
        assert.ok(
          !/^(?:firebase-admin|@line\/bot-sdk|grammy|@tanstack\/react-start\/server)(?:\/|$)/.test(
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
      const resolvedImport = resolvedImports.get(ref.value)
      const destination = resolvedImport && resolve(src, '..', resolvedImport)
      if (!destination || !modules.has(destination)) {
        const asset = /\.(?:css|json|svg|png|webp|woff2)$/.test(target) && existsSync(target)
        const mock =
          ref.kind === 'ImportExpression' &&
          (source === 'infrastructure/integrations/line/mini-app/initialize.ts' ||
            source === 'app/features/iam/authorization/mini-app-access.tsx' ||
            source === 'app/features/iam/identity/mini-app-session.ts') &&
          content.includes('__FIREBASE_LOCAL__') &&
          destination &&
          relative(src, destination).startsWith('../mocks/') &&
          existsSync(destination)
        assert.ok(asset || mock, '無法解析 ' + message)
        if (asset && localName(target).startsWith('contexts/'))
          assert.fail(message + ' 跨模組私有資產匯入')
        continue
      }
      assert.ok(production(destination), message + ' 生產程式不可匯入測試')
      if (
        (layer === 'bootstrap' || layer === 'adapters') &&
        (ref.kind === 'require' || ref.kind === 'ExportAllDeclaration')
      )
        compositionModules.push({ destination, message, untyped: ref.kind === 'require' })
      const destinationName = localName(destination)
      if (firebase)
        assert.ok(
          !destinationName.startsWith('infrastructure/integrations/firebase-admin/'),
          message + ' Firebase Web／Emulator 不得依賴 Admin Integration',
        )
      if (firebaseAdmin && destinationName.startsWith('infrastructure/integrations/firebase/'))
        assert.equal(
          destinationName,
          'infrastructure/integrations/firebase/emulators/address.ts',
          message + ' Firebase Admin 僅共用 Emulator 位址契約',
        )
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
      checkSourceEnvironment(source, destinationName, message, typeOnly)
    }
  }
  if (requireLayout) {
    for (const id of [...uiRoutes.values(), ...apiRoutes.values()]) {
      const segment = id.split('/').find((part) => part && !part.startsWith('_'))
      assert.equal(parseUsername(segment), undefined, id + ' 根路徑與可註冊 Username 衝突')
    }
  }
  for (const [file, id] of uiRoutes) {
    if (requireLayout)
      assert.ok(
        edges.get(resolve(src, generatedRouteTree))?.has(file),
        id + ' 未接入原生生成路由樹',
      )
    for (const [source, targets] of edges)
      if (localName(source).startsWith('app/'))
        assert.ok(!targets.has(file), localName(source) + ' 不得直接匯入 File Route ' + id)
  }
  for (const [route, entry] of httpEntries)
    assert.ok(
      [...apiRoutes].some(([file, id]) => id === route && edges.get(file)?.has(entry)),
      'HTTP 路由 ' + route + ' 未接入 ' + pathOf(entry),
    )
  // RPC 在框架轉換後終止瀏覽器的依賴鏈；其他共享模組均須追查實際的執行期匯入。
  const entries = [...runtimeEdges.keys()]
  const transport = (file: string) => /^routes\/functions\/.+\.functions\.ts$/.test(localName(file))
  const clientLeak = loadingBoundaryViolation(
    entries.filter((file) => browserSource(localName(file))),
    runtimeEdges,
    (file) => serverModule.test(file) || restrictedBrowserImports.has(file),
    transport,
  )
  if (clientLeak) {
    const restricted = restrictedBrowserImports.get(clientLeak.at(-1)!)
    const reason = restricted
      ? restricted + ' 瀏覽器可達的 Bot SDK 引用未登記'
      : '不可由瀏覽器間接載入'
    assert.fail(reason + ' ' + clientLeak.map(localName).join(' → '))
  }
  const serverLeak = loadingBoundaryViolation(
    entries.filter((file) => serverModule.test(file)),
    runtimeEdges,
    (file) => browserModule.test(file),
  )
  if (serverLeak)
    assert.fail('Server 不得間接載入瀏覽器實作 ' + serverLeak.map(localName).join(' → '))
  if (requireLayout) {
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
        'app/layouts/mini-app/mini-app-entry.tsx',
        (file: string) =>
          sessionForbidden(file) || localName(file) === 'app/layouts/mini-app/mini-app-shell.tsx',
      ],
      ['app/layouts/mini-app/mini-app-shell.tsx', sessionForbidden],
    ] as const) {
      const path = loadingBoundaryViolation(
        [resolve(src, entry)],
        staticEdges,
        forbidden,
        transport,
      )
      assert.ok(
        !path,
        'Loading boundary crossed: ' +
          path?.map((file) => (file.startsWith('package:') ? file : localName(file))).join(' → '),
      )
    }
  }
  assert.equal(
    graph.summary.advisedExitCode,
    0,
    graph.summary.violations
      .map(({ from, to, rule }) => rule.name + ': ' + from + ' → ' + to)
      .join('\n'),
  )
  checkCompositionBoundaries(
    src,
    entries.filter((file) => /^(bootstrap|adapters)\//.test(localName(file))),
    compositionModules,
  )
  // 跨域契約核對到具名消費者，避免公開 barrel 意外授權整個 Context。
  const mappingPath = resolve(root, 'context-mapping.json')
  const mapping: unknown = existsSync(mappingPath)
    ? JSON.parse(readFileSync(mappingPath, 'utf8'))
    : {}
  assert.ok(mapping && typeof mapping === 'object' && !Array.isArray(mapping), '跨域登記須為物件')
  const consumers = new Map<string, Set<string>>()
  for (const [consumer, targets] of Object.entries(mapping)) {
    assert.ok(
      Array.isArray(targets) &&
        targets.length > 0 &&
        targets.every((target) => contextNames.includes(target)) &&
        new Set(targets).size === targets.length,
      consumer + ' 跨域契約目標須為不重複的非空 Context 清單',
    )
    consumers.set(consumer, new Set(targets))
  }
  const observedConsumers = new Set<string>()
  const contextEdges = new Map(contextNames.map((name) => [name, new Set<string>()]))
  for (const [file, imports] of edges) {
    const [from, owner] = localName(file).split('/')
    if (from !== 'contexts') continue
    for (const dependency of imports) {
      const [to, target] = localName(dependency).split('/')
      if (to === 'contexts' && owner !== target) {
        const consumer = relative(root, file).split(sep).join('/')
        assert.ok(consumers.get(consumer)?.has(target), consumer + ' 未登記跨域契約 ' + target)
        observedConsumers.add(consumer + ' → ' + target)
        contextEdges.get(owner)?.add(target)
      }
    }
  }
  // A removed import must also retire its allowance so a future import gets reviewed.
  for (const [consumer, targets] of consumers)
    for (const target of targets) {
      const edge = consumer + ' → ' + target
      assert.ok(observedConsumers.has(edge), '未使用的跨域契約登記 ' + edge)
    }
  checkContextCycles(contextEdges)
  let overview: ReturnType<typeof checkImportDiagrams> | undefined
  if (requireLayout) {
    const architecture = readFileSync(resolve(src, '../docs/development/architecture.md'), 'utf8')
    overview = checkImportDiagrams(architecture, edges, localName)
    checkContextDiagram(architecture, contextEdges)
  }
  return {
    contexts: contextNames.length,
    count: files.length,
    view: {
      directed: true,
      overview,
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
  const providedRoot = process.argv.at(includeView ? 3 : 2)
  const root = resolve(providedRoot ?? 'src/contexts')
  const { contexts, count, view } = verifyArchitecture(root, includeView, !providedRoot)
  checkPublicDeclarations(root)
  if (includeView) console.log(JSON.stringify(view, null, 2))
  else console.log('已檢查 ' + contexts + ' 個上下文、' + count + ' 個 TypeScript 檔案')
}
