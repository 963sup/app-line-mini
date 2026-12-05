import { referencedModule } from '../verify/module-graph.ts'
import { posix } from 'node:path'
import { parseSync } from 'vite'
import { references } from '../verify/module-references.ts'

export const isScript = (path: string) => /\.(?:[cm]?[jt]s|[jt]sx)$/.test(path)

type Reference = {
  specifier: string | null
  line: number
  bindings?: { name: string; typeOnly: boolean; exported?: string }[]
  typeOnly?: true
  target?: string | null
  fromGlob?: true
}

type Call = {
  name: string
  line: number
  column: number
  package?: string
  api?: string
  arguments?: (string | null)[]
  resourcePath?: (string | null)[]
}

type Syntax = {
  imports: Reference[]
  exports: string[]
  reexportsOnly: boolean
  calls: Call[]
}

type FirestoreReceiver = {
  kind: 'store' | 'collection' | 'document' | 'query' | 'transaction' | 'batch'
  path?: (string | null)[]
}
type Receiver = FirestoreReceiver | { kind: 'auth' }

type Expression = {
  type?: string
  start?: number
  name?: string
  value?: unknown
  id?: Expression
  init?: Expression
  callee?: Expression
  object?: Expression
  property?: Expression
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

export function scanModule(file: string, source: string): Syntax {
  const result = parseSync(file, source)
  if (result.errors.length) throw new Error('Cannot parse ' + file)
  const positions = [0]
  for (const match of source.matchAll(/\n/g)) positions.push(match.index + 1)
  function position(offset: number) {
    let index = positions.length - 1
    while (index > 0 && positions[index] > offset) index--
    return { line: index + 1, column: offset - positions[index] + 1 }
  }
  const bindings = new Map<number, NonNullable<Reference['bindings']>>()
  const aliases = new Map<string, { package: string; api: string }>()
  const firestoreTypes = new Map<string, FirestoreReceiver['kind']>()
  function bind(start: number, name: string, typeOnly: boolean, exported?: string) {
    const names = bindings.get(start) ?? []
    names.push({ name, typeOnly, ...(exported && { exported }) })
    bindings.set(start, names)
  }
  for (const declaration of result.module.staticImports) {
    for (const entry of declaration.entries) {
      const api = entry.importName.name ?? entry.importName.kind
      bind(declaration.moduleRequest.start, api, entry.isType)
      const specifier = declaration.moduleRequest.value
      if (!entry.isType) aliases.set(entry.localName.value, { package: specifier, api })
      if (specifier === 'firebase-admin/firestore') {
        const kind = firestoreReceivers.get(api)
        if (kind) firestoreTypes.set(entry.localName.value, kind)
      }
    }
  }
  const exports = new Set<string>()
  for (const declaration of result.module.staticExports) {
    for (const entry of declaration.entries) {
      if (entry.moduleRequest)
        bind(
          entry.moduleRequest.start,
          entry.importName.name ?? entry.importName.kind,
          entry.isType,
          entry.exportName.name ?? (entry.exportName.kind === 'Default' ? 'default' : undefined),
        )
      if (entry.exportName.name) exports.add(entry.exportName.name)
      else if (entry.exportName.kind === 'Default') exports.add('default')
      else if (entry.moduleRequest) exports.add('*')
    }
  }
  const imports = Array.from(references(result.program), (expression): Reference => {
    const { value, start, typeOnly } = (expression ?? {}) as {
      value?: unknown
      start?: number
      typeOnly?: true
    }
    return {
      specifier: typeof value === 'string' ? value : null,
      line: position(start ?? 0).line,
      ...(typeOnly && { typeOnly }),
      ...(start !== undefined && bindings.has(start) && { bindings: bindings.get(start) }),
    }
  })
  const calls: Call[] = []
  type Receivers = Map<string, Receiver | undefined>

  function firebaseType(node?: Expression): FirestoreReceiver | undefined {
    const name = node?.typeAnnotation?.typeAnnotation?.typeName?.name
    const kind = name && firestoreTypes.get(name)
    return kind ? { kind } : undefined
  }

  function expressionReceiver(
    expression: Expression | undefined,
    scope: Receivers,
  ): Receiver | undefined {
    if (!expression) return undefined
    if (expression.type === 'Identifier') return scope.get(expression.name ?? '')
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
      if (binding?.package === 'firebase-admin/auth' && binding.api === 'getAuth')
        return { kind: 'auth' }
      if (
        (binding?.package === 'firebase-admin/firestore' && binding.api === 'getFirestore') ||
        (binding?.api === 'identityFirestore' &&
          /(?:^|\/)firebase\/admin\/identity\.server(?:\.ts)?$/.test(binding.package))
      ) {
        return { kind: 'store' }
      }
    }
    const receiver = expressionReceiver(callee?.object, scope)
    const method = callee?.property?.name
    if (!receiver || receiver.kind === 'auth' || !method) return undefined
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
        if (parameter.name)
          scope.set(
            parameter.name,
            firebaseType(parameter) ??
              (index === 0 && inTransaction ? { kind: 'transaction' } : undefined),
          )
      }
    }
    if (node.type === 'VariableDeclarator' && node.id?.name)
      scope.set(node.id.name, firebaseType(node.id) ?? expressionReceiver(node.init, scope))

    let transaction = false
    if (node.type === 'CallExpression' || node.type === 'JSXOpeningElement') {
      const callee = node.callee ?? (node.name as Expression | undefined)
      const name = callee?.name ?? callee?.property?.name
      const direct = callee?.name && !scope.has(callee.name) ? aliases.get(callee.name) : undefined
      const object = callee?.object?.name
      const namespace = object && !scope.has(object) ? aliases.get(object) : undefined
      const receiver = expressionReceiver(callee?.object, scope)
      const firestore =
        receiver &&
        receiver.kind !== 'auth' &&
        name &&
        firestoreMethods.get(receiver.kind)?.has(name)
      const auth = receiver?.kind === 'auth' && name
      const alias =
        direct ??
        (namespace?.api === 'NamespaceObject'
          ? { package: namespace.package, api: name }
          : undefined) ??
        (auth ? { package: 'firebase-admin/auth', api: name } : undefined) ??
        (firestore ? { package: 'firebase-admin/firestore', api: name } : undefined)
      transaction = Boolean(firestore && name === 'runTransaction')
      if (name && callee?.start !== undefined && alias) {
        const args = literalArguments(node)
        const returned = firestore ? expressionReceiver(node, scope) : undefined
        const path =
          receiver?.kind !== 'auth' && firestore
            ? ((returned?.kind !== 'auth' ? returned?.path : undefined) ?? receiver?.path)
            : undefined
        calls.push({
          name,
          ...position(callee.property?.start ?? callee.start),
          ...alias,
          ...(args.length > 0 && { arguments: args }),
          ...(path && { resourcePath: path }),
        })
      }
    }
    for (const [field, child] of Object.entries(node)) {
      if (field === 'arguments' && transaction && Array.isArray(child)) {
        for (const [index, argument] of child.entries()) visit(argument, scope, index === 0)
      } else visit(child, scope)
    }
  }
  visit(result.program)
  const body = result.program.body
  return {
    imports,
    exports: [...exports],
    calls,
    reexportsOnly:
      body.length > 0 &&
      body.every(
        (statement) =>
          statement.type === 'ExportAllDeclaration' ||
          (statement.type === 'ExportNamedDeclaration' && Boolean(statement.source)),
      ),
  }
}

export function moduleIndex(paths: string[], syntax: Map<string, Syntax>) {
  const known = new Set(paths)
  function localTarget(file: string, specifier: string) {
    const path = specifier.split('?')[0]
    const base = path.startsWith('@/')
      ? posix.join('src', path.slice(2))
      : posix.join(posix.dirname(file), path)
    return (
      referencedModule(base, (candidate) => known.has(candidate)) ??
      [
        base,
        ...['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts'].map((ext) => base + ext),
        ...['index.ts', 'index.tsx', 'index.js'].map((name) => posix.join(base, name)),
      ].find((candidate) => known.has(candidate)) ??
      null
    )
  }
  const imports = new Map<string, Reference[]>()
  for (const [file, record] of syntax) {
    const entries = record.imports.map((entry) => {
      const specifier = entry.specifier
      return specifier && (specifier.startsWith('.') || specifier.startsWith('@/'))
        ? { ...entry, target: localTarget(file, specifier) }
        : entry
    })
    // The architecture checker also treats this registered event glob as explicit edges.
    if (file === 'src/composition/line-events.server.ts') {
      const glob = entries.find(
        (entry) => entry.specifier === '../contexts/*/adapters/in/*.line.ts',
      )
      if (glob)
        for (const target of paths.filter((path) =>
          /^src\/contexts\/[^/]+\/adapters\/in\/[^/]+\.line\.ts$/.test(path),
        ))
          entries.push({ ...glob, target, fromGlob: true })
    }
    imports.set(file, entries)
  }
  return imports
}
