import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ContractMetadata, readApiRoutes } from './operation-contracts.tool.ts'

const revision = '969698b2f8d0d511d3ed208a3868d0772d4f5df6'
const digest = '4dce9e1717057156657c7206ad42bff60f6ca1e6982a4525d75ad5fcc2f1ceb3'
interface Schema {
  enum?: Array<unknown>
  nullable?: boolean
  oneOf?: Array<Schema>
  anyOf?: Array<Schema>
  allOf?: Array<Schema>
  $ref?: string
  type?: string
  required?: Array<string>
  properties?: Record<string, Schema>
  items?: Schema
  content?: Record<string, { schema: Schema }>
  schema?: Schema
  name?: string
  in?: string
  parameters?: Array<Schema>
  requestBody?: Schema
  responses?: Record<string, Schema>
}
interface Spec {
  paths: Record<string, Partial<Record<string, Schema>>>
  components: Record<string, Partial<Record<string, Schema>>>
}
type Shape = {
  type: string
  entries?: Partial<Record<string, Shape>>
  options?: ReadonlyArray<unknown>
  pipe?: ReadonlyArray<{ type: string; requirement?: unknown }>
  wrapped?: Shape
  item?: Shape
  literal?: unknown
}
type Contract = {
  input: Shape
  output?: Shape
  patchFields?: ReadonlyArray<string>
  actions?: Record<string, { operationId: string; input: Shape; output?: Shape }>
}
type Route = ReturnType<typeof readApiRoutes> extends Generator<infer T> ? T : never
type Finding = { rule: string; endpoint: string; file: string; detail: string }
export function loadGitHub() {
  const bytes = gunzipSync(readFileSync(new URL('./github-rest.openapi.json.gz', import.meta.url)))
  if (createHash('sha256').update(bytes).digest('hex') !== digest)
    throw Error('GitHub OpenAPI snapshot checksum mismatch')
  return JSON.parse(bytes.toString('utf8')) as Spec
}

function deref(spec: Spec, s: Schema): Schema {
  if (!s.$ref) return s
  const [, root, group, key] = s.$ref.split('/')
  const value = spec.components[group]?.[key]
  if (root !== 'components' || !value) throw Error('Unresolved OpenAPI reference ' + s.$ref)
  return value
}
function json(spec: Spec, value?: Schema) {
  if (!value) return
  const schema = deref(spec, value).content?.['application/json']?.schema
  if (schema) return deref(spec, schema)
}

export function expandPath(path: string): Array<string> {
  const match = /\/\{-(\$\w+)\}/.exec(path)
  return match
    ? [
        ...expandPath(path.replace(match[0], '')),
        ...expandPath(path.replace(match[0], '/' + match[1])),
      ]
    : [
        path
          .replace(/^\/api(?=\/)/, '')
          .replace(/\/$/, '')
          .replace(/\$(\w+)/g, '{$1}'),
      ]
}
function variants(s: Shape): Array<Shape> {
  if (s.wrapped) return variants(s.wrapped)
  return (s.type === 'union' || s.type === 'variant') && s.options
    ? (s.options as Array<Shape>).flatMap(variants)
    : [s]
}
// A selector that accepts only the default cannot represent every documented value.
export function queryGaps(parameters: ReadonlyArray<Schema>, input: Shape) {
  const shapes = variants(input)
  return parameters.flatMap(({ name, schema }) => {
    if (!name) return []
    const fields = shapes.flatMap((x) => {
      const field = x.entries?.[name]
      return field ? variants(field) : []
    })
    if (!fields.length) return [name]
    if (!schema?.enum || !fields.every((x) => x.type === 'literal' || x.type === 'picklist'))
      return []
    const supported = new Set(
      fields.flatMap((field) =>
        field.type === 'literal' ? [field.literal] : (field.options ?? []),
      ),
    )
    return schema.enum
      .filter((value) => !supported.has(value))
      .map((value) => name + '=' + String(value))
  })
}

export function bodyKeys(shape: Shape) {
  return variants(shape).flatMap(({ entries }) =>
    Object.keys(
      entries?.resource && entries.body?.entries ? entries.body.entries : (entries ?? {}),
    ),
  )
}

// Counterparts are review evidence, never aliases. An unmatched path remains a failure.
export const routeComparison: Record<string, { reason: string; references: Array<string> }> = {
  'DELETE /api/account/deletion': {
    reason:
      'Account erasure requires explicit confirmation and provider cleanup. No current-user DELETE operation.',
    references: [],
  },
  'PATCH /api/account/locale': {
    reason: 'Private interface preference is outside public profile edits.',
    references: [],
  },
  'PATCH /api/account/status': {
    reason: 'Audience and expiration apply to presence, not profile text.',
    references: [],
  },
  'POST /api/account/ownerships': {
    reason: 'Separate account administration, affiliation and ownership transitions.',
    references: [
      'PATCH /orgs/{org}',
      'DELETE /orgs/{org}',
      'PUT /orgs/{org}/memberships/{username}',
    ],
  },
  'POST /api/account/teams': {
    reason:
      'Resolve org and team slug before team changes. Enterprise links have separate eligibility.',
    references: [
      'POST /orgs/{org}/teams',
      'PATCH /orgs/{org}/teams/{team_slug}',
      'DELETE /orgs/{org}/teams/{team_slug}',
    ],
  },
  'GET /api/directory/account': {
    reason: 'Stable ID selection mixes personal, organization and enterprise views.',
    references: ['GET /user', 'GET /orgs/{org}'],
  },
  'GET /api/directory/accounts': {
    reason: 'Separate account directory from effective organization and team membership.',
    references: ['GET /user/orgs', 'GET /user/teams'],
  },
  'POST /api/iam/memberships': {
    reason: 'Bind membership and visibility to distinct user operations.',
    references: [
      'PUT /orgs/{org}/memberships/{username}',
      'DELETE /orgs/{org}/memberships/{username}',
      'PUT /orgs/{org}/public_members/{username}',
      'DELETE /orgs/{org}/public_members/{username}',
    ],
  },
  'POST /api/iam/team-memberships': {
    reason: 'Use the existing named team routes after resolving both identities.',
    references: [
      'PUT /orgs/{org}/teams/{team_slug}/memberships/{username}',
      'DELETE /orgs/{org}/teams/{team_slug}/memberships/{username}',
    ],
  },
  'GET /api/projects/boards': {
    reason: 'Use named owner lists. Board details also depend on current source visibility.',
    references: ['GET /users/{username}/projectsV2', 'GET /orgs/{org}/projectsV2'],
  },
  'POST /api/projects/boards': {
    reason: 'Project creation has no corresponding POST in the pinned REST description.',
    references: [],
  },
  'POST /api/projects/settings': {
    reason:
      'The pinned REST description has project reads only at this address. Keep change and removal evidence separate.',
    references: [],
  },
  'GET /api/projects/summary': {
    reason: 'Anonymous summaries may disclose only the public title.',
    references: [
      'GET /users/{username}/projectsV2/{project_number}',
      'GET /orgs/{org}/projectsV2/{project_number}',
    ],
  },
  'POST /api/repository/access': {
    reason: 'Individual grants, team grants and base policy have different decision owners.',
    references: [
      'GET /repos/{owner}/{repo}/collaborators',
      'PUT /repos/{owner}/{repo}/collaborators/{username}',
      'PUT /orgs/{org}/teams/{team_slug}/repos/{owner}/{repo}',
    ],
  },
  'GET /api/repository/summary': {
    reason: 'Resolve public names while preserving the anonymous disclosure limit.',
    references: ['GET /repos/{owner}/{repo}'],
  },
}

// Scope describes the source of authority. It never suppresses an audit finding.
export function contractScope(path: string): 'direct' | 'adapted' | 'integration' | 'extension' {
  const [root, owner, repo, section] = path
    .replace(/^\/api\//, '/')
    .slice(1)
    .split('/')
  if (
    [
      '/api/telegram/webhook',
      '/api/telegram/identity',
      '/api/line/webhook',
      '/api/line/group-notifications',
      '/api/firebase-session',
      '/api/firebase-token',
    ].includes(path)
  )
    return 'integration'
  if (
    [
      '/api/finance/claims',
      '/api/internal/repository-event-retries',
      '/api/content/announcements',
      '/api/automation/follow-ups',
    ].includes(path)
  )
    return 'extension'
  if (
    ['/api/knowledge/entries', '/api/repository/files/download'].includes(path) ||
    (root === 'repos' &&
      owner &&
      repo &&
      [
        'actions',
        'branches',
        'commits',
        'compare',
        'contents',
        'forks',
        'pulls',
        'tags',
        'version-control',
      ].includes(section))
  )
    return 'adapted'
  return 'direct'
}

type Candidate = Pick<ContractMetadata, 'file' | 'exportName' | 'endpoint' | 'action' | 'id'>
function completeUnion(contract: Contract, ops: Array<Candidate>) {
  const first = ops.at(0)
  const actions = contract.actions
  const options = contract.input.options
  return Boolean(
    first &&
    actions &&
    options &&
    ['union', 'variant'].includes(contract.input.type) &&
    ops.length > 1 &&
    Object.keys(actions).length === ops.length &&
    options.length === ops.length &&
    new Set(options).size === ops.length &&
    new Set(ops.map((o) => o.id)).size === ops.length &&
    new Set(ops.map((o) => o.action)).size === ops.length &&
    ops.every(
      (op) =>
        op.file === first.file &&
        op.endpoint === first.endpoint &&
        op.exportName === first.exportName &&
        op.action &&
        actions[op.action]?.operationId === op.id &&
        options.includes(actions[op.action].input),
    ),
  )
}
function explicitActions(contract: Contract, ops: Array<Candidate>) {
  if (!completeUnion(contract, ops)) return false
  const entries = ops.map((op) => contract.actions?.[op.action ?? '']?.input.entries)
  const values = (shape: Shape) =>
    shape.type === 'literal'
      ? [shape.literal]
      : shape.type === 'picklist'
        ? shape.options
        : undefined
  const prefix = (shape: Shape) => shape.pipe?.find((x) => x.type === 'starts_with')?.requirement
  return entries.every(
    (left, i) =>
      left?.action?.type === 'literal' &&
      entries.slice(i + 1).every((right) =>
        Object.keys(left).some((key) => {
          const a = left[key],
            b = right?.[key]
          if (!a || !b) return false
          const x = values(a),
            y = values(b)
          if (x && y) return x.every((v) => !y.includes(v))
          const l = prefix(a),
            r = prefix(b)
          return (
            typeof l === 'string' && typeof r === 'string' && !l.startsWith(r) && !r.startsWith(l)
          )
        }),
      ),
  )
}
export function patchFields(contract: Contract, ops: Array<Candidate>) {
  if (!ops.at(0)?.endpoint?.startsWith('PATCH ') || !completeUnion(contract, ops)) return
  if (contract.patchFields) {
    const declared = new Set(bodyKeys(contract.input))
    if (
      contract.patchFields.every(
        (key) => declared.has(key) && !['action', 'id', 'organizationId'].includes(key),
      )
    )
      return contract.patchFields
    return
  }
  if (
    variants(contract.input).every(
      (v) => v.entries?.resource && v.entries.body?.type === 'strict_object',
    )
  )
    return bodyKeys(contract.input)
}

function disjoint(schema: Schema, shape: Shape) {
  const type = schema.type
  if (!type || shape.type === 'unknown' || shape.type === 'any') return false
  const kind = shape.entries
    ? 'object'
    : shape.type === 'literal'
      ? typeof shape.literal
      : shape.type
  return (
    ['array', 'object', 'string', 'number', 'boolean'].includes(kind) &&
    kind !== type &&
    !(kind === 'number' && type === 'integer')
  )
}
// Field intent is independent of acceptance. An adaptation still needs executable evidence.
const adaptations: Record<string, string> = {
  gitignore_template: 'resource exclusion policy',
  license_template: 'usage terms',
  auto_init: 'initial documents',
  default_branch: 'published revision line',
  allow_merge_commit: 'approved revision merge',
  allow_squash_merge: 'consolidated publication',
  allow_rebase_merge: 'revision replay',
  allow_auto_merge: 'automatic publication after checks',
  allow_update_branch: 'refresh revision baseline',
  delete_branch_on_merge: 'retire incorporated drafts',
  web_commit_signoff_required: 'author attestation',
  allow_forking: 'derived copy policy',
  is_template: 'resource template',
  security_and_analysis: 'compliance checks',
  has_pull_requests: 'change requests',
  pull_request_creation_policy: 'change request eligibility',
  squash_merge_commit_message: 'consolidated change summary',
  squash_merge_commit_title: 'consolidated change title',
  merge_commit_title: 'publication title',
  merge_commit_message: 'publication summary',
  use_squash_pr_title_as_default: 'reuse change request title',
  has_downloads: 'export permission',
  commits_url: 'revision history',
  branches_url: 'revision lines',
  compare_url: 'revision comparison',
  pulls_url: 'change requests',
  deployments_url: 'effective releases',
  merges_url: 'revision merges',
  statuses_url: 'validation results',
  forks_url: 'derived copies',
  pushed_at: 'latest revision submission',
}
const gitOnly = new Set([
  'hash_algorithm',
  'ssh_url',
  'git_url',
  'svn_url',
  'clone_url',
  'git_refs_url',
  'git_tags_url',
  'git_commits_url',
  'blobs_url',
  'trees_url',
  'keys_url',
])
export function fieldPolicy(field: string) {
  if (field === 'id') return 'representation'
  if (gitOnly.has(field)) return 'excluded'
  return Object.hasOwn(adaptations, field) ? 'adapted' : 'direct'
}
export function directOutputGap(spec: Spec, expected: Schema, actual: Shape) {
  return outputGap(spec, expected, actual, true)
}
export function outputGap(
  spec: Spec,
  expected: Schema,
  actual: Shape,
  direct = false,
): string | undefined {
  if ((actual.type === 'union' || actual.type === 'variant') && actual.options) {
    for (const option of actual.options as Array<Shape>) {
      const gap = outputGap(spec, expected, option, direct)
      if (gap) return gap
    }
    return
  }
  if (actual.type === 'nullable' && actual.wrapped) {
    if (!expected.nullable) return 'unexpected nullable response'
    return outputGap(spec, expected, actual.wrapped, direct)
  }
  if (expected.allOf) {
    for (const part of expected.allOf) {
      const gap = outputGap(spec, deref(spec, part), actual, direct)
      if (gap) return 'allOf ' + gap
    }
  }
  for (const mode of ['oneOf', 'anyOf'] as const) {
    const options = expected[mode]?.map((x) => deref(spec, x))
    if (!options) continue
    const gaps = options.map((x) => outputGap(spec, x, actual, direct))
    if (!gaps.includes(undefined)) return mode + ' ' + gaps.join(' | ')
    if (
      mode === 'oneOf' &&
      options.some((x, i) => i !== gaps.indexOf(undefined) && !disjoint(x, actual))
    )
      return 'unverified oneOf exclusivity'
  }
  if (
    !expected.type &&
    !expected.properties &&
    (expected.allOf?.length || expected.oneOf?.length || expected.anyOf?.length)
  )
    return
  if (expected.type === 'string') {
    const values =
      actual.type === 'literal'
        ? [actual.literal]
        : actual.type === 'picklist'
          ? actual.options
          : undefined
    if (
      values?.length &&
      values.every((x) => typeof x === 'string' && (!expected.enum || expected.enum.includes(x)))
    )
      return
    if (expected.enum) return 'unverified string enum'
  }
  if (
    expected.type === 'integer' &&
    actual.type === 'number' &&
    actual.pipe?.some((step) => step.type === 'integer' || step.type === 'safe_integer')
  )
    return
  if (expected.type === 'array') {
    if (actual.type !== 'array' || !actual.item) return 'expected array, found ' + actual.type
    if (!expected.items) return
    const gap = outputGap(spec, deref(spec, expected.items), actual.item, direct)
    return gap && '[]' + (gap.startsWith('[') ? '' : '.') + gap
  }
  if (expected.type === 'object' || expected.properties) {
    if (!actual.entries) return 'expected object, found ' + actual.type
    const absent = (expected.required ?? []).filter(
      (k) =>
        !actual.entries?.[k] ||
        ['optional', 'exact_optional', 'nullish'].includes(actual.entries[k].type),
    )
    if (absent.length) return 'missing required ' + absent.join(',')
    for (const name of expected.required ?? []) {
      const child = expected.properties?.[name]
      const entry = actual.entries[name]
      if (!child || !entry) return 'unverified field ' + name
      const required = deref(spec, child)
      if (
        direct &&
        name === 'id' &&
        ['integer', 'number'].includes(required.type ?? '') &&
        entry.type === 'string' &&
        entry.pipe?.some((x) => x.type === 'non_empty') &&
        entry.pipe.some((x) => x.type === 'max_length')
      )
        continue
      const gap = outputGap(spec, required, entry, direct)
      if (gap) return name + (gap.startsWith('[') ? '' : '.') + gap
    }
    return
  }
  if (!expected.type) return 'unverified composite response'
  if (actual.type !== expected.type) return 'expected ' + expected.type + ', found ' + actual.type
}

export async function auditGitHub(routes: Array<Route>, operations: Array<ContractMetadata>) {
  const spec = loadGitHub()
  const issues: Array<Finding> = []
  const representations: Array<Finding> = []
  const fields: Array<{
    endpoint: string
    operation: string
    part: string
    field: string
    policy: string
    meaning?: string
    gap: string
  }> = []

  const paths = Object.keys(spec.paths).map((path) => ({ path, parts: path.split('/') }))
  const coverage = new Map<string, Set<string>>()
  let checked = 0,
    matched = 0
  for (const route of routes)
    for (const handler of route.handlers.properties) {
      const method = String(handler.key?.name ?? handler.key?.value).toLowerCase()
      const endpoint = method.toUpperCase() + ' ' + route.path
      const candidates = operations.filter((o) => o.endpoint === endpoint)
      const report = (rule: string, detail: string, file = route.file) => {
        issues.push({ rule, endpoint, file, detail })
      }
      let shared: ReadonlyArray<string> | undefined
      let explicit = false
      if (
        candidates.length > 1 &&
        expandPath(route.path).length === 1 &&
        contractScope(route.path) === 'direct'
      ) {
        const first = candidates[0]
        const exports = await import(pathToFileURL(resolve(first.file)).href)
        const source: Contract = exports[first.exportName]
        explicit = explicitActions(source, candidates)
        shared = patchFields(source, candidates)
      }
      if (candidates.length > 1 && !shared && !explicit)
        report('dispatch', candidates.map((o) => o.id).join(', '))
      for (const path of expandPath(route.path)) {
        checked++
        const parts = path.split('/')
        const match = paths
          .filter(
            (p) =>
              p.parts.length === parts.length &&
              p.parts.every((s, i) => s === parts[i] || s.startsWith('{')),
          )
          .sort((a, b) => a.path.split('{').length - b.path.split('{').length)
          .at(0)
        if (!match) {
          const mapping = Object.hasOwn(routeComparison, endpoint)
            ? routeComparison[endpoint]
            : undefined
          if (mapping)
            for (const ref of mapping.references) {
              const [verb, template] = ref.split(' ')
              if (!spec.paths[template]?.[verb.toLowerCase()])
                throw Error('Unknown operation reference ' + ref)
            }
          report(
            'unmapped',
            mapping ? [path, mapping.reason, ...mapping.references].join(' | ') : path,
          )
          continue
        }
        const fixed = match.parts.some(
          (part, i) => part.startsWith('{') && !parts[i].startsWith('{'),
        )
        if (fixed) report('fixed-path', path + ' -> ' + match.path)
        else {
          const seen = coverage.get(match.path) ?? new Set<string>()
          seen.add(method)
          coverage.set(match.path, seen)
        }
        const target = spec.paths[match.path][method]
        if (!target) {
          report('method', match.path)
          continue
        }
        matched++
        if (!fixed && match.path !== path) report('parameters', path + ' -> ' + match.path)
        if (!candidates.length) {
          report('unverified', 'no operation contract')
          continue
        }
        if (candidates.length > 1 && expandPath(route.path).length > 1) {
          report('unverified', 'ambiguous dispatch for ' + path)
          continue
        }
        const errors = Object.entries(target.responses ?? {})
          .filter(([code]) => code.startsWith('4'))
          .filter(([, value]) => json(spec, value)?.properties?.message)
        const success = Object.keys(target.responses ?? {}).filter((s) => /^2\d\d$/.test(s))
        const query = (target.parameters ?? [])
          .map((p) => deref(spec, p))
          .filter((p) => p.in === 'query')
        const body = json(spec, target.requestBody)
        for (const op of candidates) {
          const add = (rule: string, note: string) => report(rule, op.id + ' ' + note, op.file)
          const module = await import(pathToFileURL(resolve(op.file)).href)
          const contract: Contract = module[op.exportName]
          const action = op.action ? contract.actions?.[op.action] : undefined
          const input = action?.input ?? contract.input
          const output = action?.output ?? contract.output
          const direct = contractScope(route.path) === 'direct'
          const record = (part: string, field: string, gap: string) => {
            if (!direct) return
            fields.push({
              endpoint,
              operation: op.id,
              part,
              field,
              policy: fieldPolicy(field),
              meaning: adaptations[field],
              gap,
            })
          }
          const missing = queryGaps(query, input)
          for (const key of missing) record('query', key, 'not declared')
          if (missing.length) add('query', 'not declared at boundary: ' + missing.join(','))
          if (body) {
            const bodyNames = Object.keys(body.properties ?? {})
            const wire = shared ?? bodyKeys(input)
            const absent = bodyNames.filter((k) => !wire.includes(k))
            if (
              !bodyNames.length ||
              (wire.includes('body') && !body.properties?.body) ||
              input.entries?.body?.type === 'unknown'
            )
              add('request-unverified', 'provide a verifiable wire body schema')
            else if (absent.length && (!shared || op === candidates[0])) {
              for (const key of absent) record('request', key, 'not declared')
              const note = 'undeclared body fields: ' + absent.join(',')
              if (shared) report('request', note, op.file)
              else add('request', note)
            }
          }
          if (!success.includes(String(op.status)))
            add('status', String(op.status) + ' -> ' + success.join('|'))
          const response = target.responses?.[String(op.status)] ?? target.responses?.[success[0]]
          const schema = json(spec, response)
          if (!output) {
            add('unverified', 'no static output')
            continue
          }
          const shapes = variants(output)
          const ok = shapes.filter((x) => !x.entries?.status || x.entries.status.literal === 'ok')
          if (schema) {
            if (!ok.length) add('unverified', 'cannot identify success shape')
            for (const actual of ok) {
              const gap = outputGap(spec, schema, actual)
              if (gap && direct) {
                const inspect = (fragment: Schema, shape: Shape, prefix: string) => {
                  const expected = deref(spec, fragment)
                  if (expected.items && shape.item)
                    inspect(expected.items, shape.item, prefix + '[]')
                  for (const option of expected.allOf ?? []) inspect(option, shape, prefix)
                  for (const [index, option] of (expected.oneOf ?? expected.anyOf ?? []).entries())
                    inspect(option, shape, prefix + '#' + index)
                  for (const key of expected.required ?? []) {
                    const member = shape.entries?.[key]
                    const child = expected.properties?.[key]
                    const mismatch =
                      member && child ? outputGap(spec, deref(spec, child), member) : 'missing'
                    if (mismatch) record('response' + prefix, key, mismatch)
                    if (mismatch && child && member?.entries)
                      inspect(child, member, prefix + '.' + key)
                  }
                }
                inspect(schema, actual, '')
                const remaining = directOutputGap(spec, schema, actual)
                if (!remaining)
                  representations.push({
                    rule: 'representation',
                    endpoint,
                    file: op.file,
                    detail: op.id + ' ' + gap,
                  })
                else add('response', remaining)
              } else if (gap) add('response', gap)
            }
          } else if (op.status !== 204) add('unverified', 'no JSON success schema')
          if (errors.length && !shapes.some((x) => x.entries?.message?.type === 'string'))
            add(
              'error-envelope',
              'no declared message for ' + errors.map(([code]) => code).join('|'),
            )
        }
      }
    }
  for (const [path, seen] of coverage)
    for (const method of Object.keys(spec.paths[path])) {
      if (/^(get|post|put|patch|delete|head|options|trace)$/.test(method) && !seen.has(method))
        issues.push({
          rule: 'missing-method',
          endpoint: method.toUpperCase() + ' ' + path,
          file: 'src/interfaces/routes/api',
          detail: 'official operation absent on mapped path',
        })
    }
  return {
    revision,
    fields,
    representations,
    checked,
    matched,
    issues: issues.map((issue) => ({
      ...issue,
      scope: contractScope(issue.endpoint.split(' ')[1]),
    })),
  }
}
