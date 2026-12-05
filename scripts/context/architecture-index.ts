import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { componentDecision, components } from '../generate/components/catalog.ts'
import { key, paths, plannedComponents, readCatalog, type Role } from '../generate/feature-plan.ts'

// Handwritten models may express several tactical responsibilities in the same module.
const models: Record<string, string[]> = {
  'account/ownership': ['invariant'],
  'contract/contract': ['entity', 'factory', 'invariant'],
  'project/project': ['read-model', 'invariant'],
  'repository/document/document': ['entity', 'invariant'],
  'repository/label': ['value-object', 'invariant'],
  'repository/milestone': ['value-object', 'invariant'],
  'repository/repository': ['entity', 'factory'],
  'repository/wiki': ['entity', 'value-object', 'invariant'],
}

const roles: Record<Exclude<Role, 'useCase'>, string[]> = {
  test: [],
  domain: ['domain-policy'],
  port: ['gateway'],
  adapter: ['integration'],
  composition: ['composition-root'],
  input: ['validation'],
  contractInput: ['transport-mapper'],
  rpc: ['controller'],
  httpHandler: ['http'],
  http: ['http'],
  page: ['ui'],
  ui: ['ui'],
  query: ['ui'],
  queryOptions: ['ui'],
  chat: ['line'],
  bot: ['api-client'],
  liff: ['api-client'],
  service: ['api-client'],
  queue: ['queue'],
  liffAdmin: ['api-client'],
  channelToken: ['api-client'],
}

function responsibility(path: string, source: string) {
  const [, scope, owner, area, side] = path.split('/')
  const file = posix.basename(path)
  if (scope === 'contexts') {
    if (area === 'tests') return []
    if (area === 'domain') {
      const model = path.split('/domain/')[1].slice(0, -3)
      if (owner === 'iam') return ['domain-policy']
      if (models[owner + '/' + model]) return models[owner + '/' + model]
    }
    if (area === 'composition') return ['composition-root']
    if (area === 'ui') return ['ui']
    if (area === 'contracts')
      return file === 'ownership-input.ts' || file === 'workspace-selection.ts'
        ? ['dto', 'validation']
        : ['dto']
    if (area === 'adapters' && side === 'in')
      return [file.includes('.functions.') ? 'controller' : 'validation']
    if (area === 'adapters' && side === 'out') {
      if (file === 'account-owner.ts') return ['data-mapper']
      return /(?:firebase-admin\/firestore|firebase\/firestore|identityFirestore\()/.test(source)
        ? ['persistence']
        : ['integration']
    }
    const dir = posix.dirname(path).split('/').slice(3).join('/')
    return Object.keys(components).filter(
      (kind) => !components[kind].owner && components[kind].directory === dir,
    )
  }
  if (scope === 'routes') return [owner === 'api' ? 'http' : 'ui']
  if (scope === 'composition') return ['composition-root']
  if (scope === 'layouts' || (scope === 'shadcn' && owner !== 'lib')) return ['ui']
  if (scope === 'shadcn') return [] // shadcn styling utility
  if (scope !== 'integrations') return ['bootstrap']
  if (file.endsWith('.tsx') || path.includes('/ui/')) return ['ui']
  if (file.includes('.http.')) return ['http']
  if (owner === 'http') return [file.includes('upstream') ? 'api-client' : 'http']
  if (file.includes('outbox')) return ['outbox']
  if (file.includes('inbox')) return ['persistence', 'queue']
  if (file.startsWith('enqueue')) return ['queue']
  if (path.includes('/webhook/'))
    return ['line', file.startsWith('receive') ? 'event-consumer' : 'validation']
  if (path.includes('/events/')) return ['event-consumer', 'transport-dto']
  if (file.includes('token') || file === 'coordinates.ts') return ['validation', 'integration']
  return ['integration']
}

export function implementationMap(
  stage: string,
  files: readonly string[],
  syntax: ReadonlyMap<string, { reexportsOnly: boolean }>,
) {
  const contracts = new Map<
    string,
    {
      operation: string
      role: Role | 'component'
      kinds: string[]
      reuse: boolean
      enabled: boolean
    }[]
  >()
  for (const d of readCatalog(join(stage, 'docs/features'))) {
    function add(path: string, role: Role | 'component', kinds: string[], reuse: boolean) {
      const list = contracts.get(path) ?? []
      list.push({ operation: key(d), role, kinds, reuse, enabled: d.productionEnabled === true })
      contracts.set(path, list)
    }
    for (const [role, path] of Object.entries(paths(d)) as [Role, string][]) {
      add(path, role, role === 'useCase' ? [d.kind] : roles[role], !!d.reuse?.[role])
    }
    for (const part of plannedComponents(d)) add(part.path, 'component', [part.kind], !!part.reuse)
  }
  return Object.fromEntries(
    files
      .filter((path) => path.startsWith('src/') && /\.[cm]?[jt]sx?$/.test(path))
      .map((path) => {
        const [, scope, name, area] = path.split('/')
        const owner =
          scope === 'contexts' || scope === 'integrations'
            ? scope + '/' + name
            : 'application/' + scope.split('.')[0]
        const operations = contracts.get(path) ?? []
        const source = readFileSync(posix.join(stage, path), 'utf8')
        const selected = operations.flatMap((o) =>
          o.role === 'adapter' ? responsibility(path, source) : o.kinds,
        )
        const reexportsOnly = syntax.get(path)?.reexportsOnly
        const kinds = reexportsOnly
          ? []
          : [...new Set(selected.length ? selected : responsibility(path, source))]
        const header = source.split('\n', 1)[0]
        const visibility =
          scope === 'contexts' && /^src\/contexts\/[^/]+\/(contracts|ui)\/index\.tsx?$/.test(path)
            ? 'public-entry'
            : header === '/** @publicServerContract */'
              ? 'public-server'
              : header.startsWith('/** @publicHttpRoute ')
                ? header.slice('/** @publicHttpRoute '.length, -3).trim()
                : undefined
        const support = reexportsOnly
          ? 're-export'
          : area === 'tests'
            ? 'test'
            : scope === 'shadcn' && name === 'lib'
              ? 'ui-utility'
              : undefined
        assert.ok(kinds.length || support, '尚未映射架構責任：' + path)
        return [
          path,
          {
            owner,
            evidence: operations.length ? 'feature-contract-and-source' : 'source-classification',
            kinds,
            layers: [...new Set(kinds.map((kind) => componentDecision(kind).layer))],
            visibility,
            support,
            operations,
          },
        ]
      }),
  )
}
