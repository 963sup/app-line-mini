import { readFileSync } from 'node:fs'
import { posix } from 'node:path'

const groups = [
  [/^@tanstack\/(?:react-router|router-core)(?:\/|$)/, 'tanstack/router'],
  [/^@tanstack\/(?:react-start|start-(?:client|server)-core)(?:\/|$)/, 'tanstack/start'],
  [/^@tanstack\/(?:react-db|db|query-db-collection)(?:\/|$)/, 'tanstack/db'],
  [/^@tanstack\/(?:react-query|query-core)(?:\/|$)/, 'tanstack/query'],
  [/^@tanstack\/(?:react-form(?:-start)?|form-core)(?:\/|$)/, 'tanstack/form'],
  [/^(?:firebase|firebase-admin)\/auth(?:\/|$)/, 'firebase/auth'],
  [/^(?:firebase|firebase-admin)\/firestore(?:\/|$)/, 'firebase/firestore'],
  [/^(?:firebase|firebase-admin)\/storage(?:\/|$)/, 'firebase/storage'],
  [/^firebase\/app-check(?:\/|$)/, 'firebase/app-check'],
]

function registry(map, key) {
  if (!map.has(key)) map.set(key, [])
  return map.get(key)
}

function firebaseConfig(stage, files) {
  const environments = new Map()
  const indexes = new Map()
  const rules = []
  for (const [path, environment] of [
    ['firebase.json', 'cloud'],
    ['src/integrations/firebase/firebase.local.json', 'emulator'],
  ]) {
    if (!files.has(path)) continue
    const config = JSON.parse(readFileSync(posix.join(stage, path), 'utf8'))
    for (const service of ['firestore', 'storage']) {
      const configured = config[service]?.rules
      if (!configured) continue
      const target = posix.join(posix.dirname(path), configured)
      if (!files.has(target)) throw new Error(path + ' references missing ' + target)
      registry(environments, target).push({ environment, service, config: path })
      if (service !== 'firestore' || !config.firestore.indexes) continue
      const indexPath = posix.join(posix.dirname(path), config.firestore.indexes)
      if (!files.has(indexPath)) throw new Error(path + ' references missing Firestore indexes')
      registry(indexes, indexPath).push({ environment, config: path })
    }
  }
  for (const [path, deployments] of environments) {
    const source = readFileSync(posix.join(stage, path), 'utf8')
    // Track nested match scopes while skipping braces in strings and comments.
    const scopes = []
    const tokens =
      /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\bmatch\s+(\/[^\s]+)\s*\{|[{}]/g
    for (const match of source.matchAll(tokens)) {
      if (match[0] === '}') scopes.pop()
      if (match[0] === '{') scopes.push('')
      if (!match[1]) continue
      const pattern = scopes.join('') + match[1]
      scopes.push(match[1])
      rules.push({
        path,
        line: source.slice(0, match.index).split('\n').length,
        pattern: pattern.replace(/^\/databases\/\{[^}]+\}\/documents(?=\/|$)/, '') || '/',
        service: deployments[0].service,
        environments: deployments.map(({ environment }) => environment),
        configs: deployments.map(({ config }) => config),
      })
    }
  }
  return {
    rules,
    indexes: [...indexes].flatMap(([path, deployments]) =>
      JSON.parse(readFileSync(posix.join(stage, path), 'utf8')).indexes.map((index, position) => ({
        path,
        pointer: '/indexes/' + position,
        deployments,
        ...index,
      })),
    ),
  }
}

function segments(path) {
  return path.split('/').filter(Boolean)
}

function matchesDocument([segment, ...rule], document) {
  if (!segment) return document.length === 0
  if (/^\{[^=]+=\*\*\}$/.test(segment))
    return Array.from({ length: document.length + 1 }, (_, offset) => offset).some((offset) =>
      matchesDocument(rule, document.slice(offset)),
    )
  return (
    document.length > 0 &&
    (segment === document[0] ||
      ['{document}', '{dynamic}'].includes(document[0]) ||
      /^\{[^=]+\}$/.test(segment)) &&
    matchesDocument(rule, document.slice(1))
  )
}

export function sourceTier(path) {
  if (
    /(?:^|\/)(?:AGENTS\.md|CONTEXT\.md|language\.md|[^/]+\.rules)$/.test(path) ||
    /^docs\/(?:architecture|features)\/.+\.(?:mdx?|json)$/.test(path)
  )
    return 'contract'
  if (/^(?:mocks|tests)\//.test(path) || path.includes('/tests/')) return 'verification'
  if (path.startsWith('src/') && !path.endsWith('.gen.ts')) return 'implementation'
  return 'support'
}

export function buildCatalog(stage, source, files) {
  const owners = new Map()
  const capabilities = new Map()
  const operations = new Map()
  const dependencies = new Map()
  const contextDependencies = new Map()
  const resources = []
  const collections = new Map()
  const routes = []
  const { rules, indexes } = firebaseConfig(stage, files)
  const contexts = {}
  const guides = Object.fromEntries(
    [...files.keys()]
      .filter((path) => path === 'AGENTS.md' || path.endsWith('/AGENTS.md'))
      .map((path) => {
        let directory = posix.dirname(posix.dirname(path))
        while (directory !== '.' && !files.has(directory + '/AGENTS.md'))
          directory = posix.dirname(directory)
        return [
          path,
          path === 'AGENTS.md' ? null : directory === '.' ? 'AGENTS.md' : directory + '/AGENTS.md',
        ]
      }),
  )
  const provenance = source.sourceSha256

  for (const path of files.keys()) {
    const match = /^src\/contexts\/([^/]+)\/CONTEXT\.md$/.exec(path)
    if (!match) continue
    const directory = posix.dirname(path)
    contexts[match[1]] = {
      owner: 'contexts/' + match[1],
      charter: path,
      language: files.has(directory + '/language.md') ? directory + '/language.md' : undefined,
      guide: files.has(directory + '/AGENTS.md') ? directory + '/AGENTS.md' : undefined,
    }
  }

  for (const [path, entry] of files) {
    const parts = segments(path)
    const owner =
      entry.architecture?.owner ??
      ((['scripts', 'mocks', 'tests'].includes(parts[0]) && parts[1] === 'firebase') ||
      (parts[0] === 'src' && parts[1] === 'integrations' && parts[2] === 'firebase')
        ? 'integrations/firebase'
        : undefined)
    if (owner) registry(owners, owner).push(path)
    for (const operation of entry.architecture?.operations ?? [])
      registry(operations, operation.operation).push({
        path,
        owner,
        contract: 'docs/features/' + operation.operation + '.json',
        ...operation,
      })
    for (const ref of entry.imports ?? []) {
      if (!ref.target) continue
      const edge = {
        path,
        line: ref.line,
        bindings: ref.bindings,
        typeOnly: ref.typeOnly,
        fromGlob: ref.fromGlob,
      }
      registry(dependencies, ref.target).push(edge)
      const targetOwner = files.get(ref.target)?.architecture?.owner
      if (owner && targetOwner && owner !== targetOwner)
        registry(contextDependencies, owner + ' → ' + targetOwner).push({
          ...edge,
          target: ref.target,
        })
    }
    for (const call of entry.syntax?.calls ?? []) {
      const capability = groups.find(([pattern]) => pattern.test(call.package ?? ''))?.[1]
      if (!capability) continue
      const evidence = { path, owner, line: call.line, column: call.column, api: call.api }
      registry(capabilities, capability).push(evidence)
      if (/^connect(?:Auth|Firestore|Storage)Emulator$/.test(call.api))
        registry(capabilities, 'firebase/emulator').push(evidence)
      if (capability === 'tanstack/router' && call.api === 'createFileRoute' && call.arguments?.[0])
        routes.push({ ...evidence, routeId: call.arguments[0] })
      if (
        capability === 'tanstack/router' &&
        path === 'src/routes/__root.tsx' &&
        ['createRootRoute', 'createRootRouteWithContext'].includes(call.api)
      )
        routes.push({ ...evidence, routeId: '__root__' })
      if (capability !== 'firebase/firestore') continue
      if (['runTransaction', 'batch', 'writeBatch'].includes(call.api))
        registry(capabilities, 'firebase/firestore/transaction').push(evidence)
      if (call.api === 'onSnapshot')
        registry(capabilities, 'firebase/firestore/snapshot').push(evidence)
      if (!call.resourcePath && call.api !== 'collection' && call.api !== 'doc') continue
      const pathArguments =
        call.resourcePath ??
        (call.package === 'firebase/firestore' ? call.arguments?.slice(1) : undefined)
      if (!pathArguments?.length || !pathArguments.some((part) => part !== null)) continue
      const resource = pathArguments.flatMap((part) =>
        part === null ? ['{dynamic}'] : segments(part),
      )
      const collection = resource.length % 2 === 0 ? resource.slice(0, -1) : resource
      if (!collection.length || collection.every((segment) => segment === '{dynamic}')) continue
      const name = '/' + collection.join('/')
      if (!collections.has(name)) {
        collections.set(name, {
          rules: rules.flatMap(({ pattern, service }, index) =>
            service === 'firestore' &&
            matchesDocument(segments(pattern), [...collection, '{document}'])
              ? [index]
              : [],
          ),
          indexes: indexes.flatMap(({ collectionGroup }, index) =>
            collectionGroup === collection.at(-1) ? [index] : [],
          ),
        })
      }
      resources.push({
        ...evidence,
        sdk: call.package === 'firebase-admin/firestore' ? 'admin' : 'client',
        collection: name,
      })
    }
  }
  for (const rule of rules) registry(capabilities, 'firebase/security-rules').push(rule)
  // A matching rule is a source candidate. Authorization is established by Emulator tests.
  return {
    provenance,
    guides,
    contexts,
    owners: Object.fromEntries(owners),
    operations: Object.fromEntries(operations),
    capabilities: Object.fromEntries(capabilities),
    routes,
    resources,
    collections: Object.fromEntries(collections),
    rules,
    indexes,
    dependencies: Object.fromEntries(dependencies),
    contextDependencies: Object.fromEntries(contextDependencies),
  }
}
