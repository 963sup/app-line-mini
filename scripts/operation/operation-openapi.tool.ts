import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ContractMetadata, readApiRoutes } from './operation-contracts.tool.ts'

const revision = '969698b2f8d0d511d3ed208a3868d0772d4f5df6'
const digest = '4dce9e1717057156657c7206ad42bff60f6ca1e6982a4525d75ad5fcc2f1ceb3'
interface Schema {
  title?: string
  enum?: Array<unknown>
  nullable?: boolean
  additionalProperties?: boolean | Schema
  oneOf?: Array<Schema>
  anyOf?: Array<Schema>
  allOf?: Array<Schema>
  $ref?: string
  type?: string
  required?: Array<string>
  properties?: Record<string, Schema>
  minItems?: number
  items?: Schema
  content?: Record<string, { schema: Schema }>
  schema?: Schema
  name?: string
  in?: string
  parameters?: Array<Schema>
  requestBody?: Schema
  responses?: Record<string, Schema>
  headers?: Partial<Record<string, Schema>>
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
  items?: ReadonlyArray<Shape>
  item?: Shape
  literal?: unknown
}
type Contract = {
  emptySuccessObject?: true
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

// Counterparts are explicit product mappings, never route aliases. The local inventory remains mandatory.
export const routeComparison: Record<string, { reason: string; references: Array<string> }> = {
  'POST /api/automation/follow-ups': {
    reason: 'Follow-up scheduling and local reminders',
    references: [],
  },
  'POST /api/content/announcements': {
    reason: 'Announcement inbox and acknowledgement',
    references: [],
  },
  'POST /api/finance/claims': { reason: 'Expense claim and approval lifecycle', references: [] },
  'POST /api/firebase-session': { reason: 'Firebase session creation', references: [] },
  'DELETE /api/firebase-session': { reason: 'Firebase session termination', references: [] },
  'POST /api/firebase-token': { reason: 'Firebase identity exchange', references: [] },
  'GET /api/internal/repository-event-retries': {
    reason: 'Internal event delivery recovery',
    references: [],
  },
  'POST /api/line/group-notifications': {
    reason: 'LINE group delivery preferences',
    references: [],
  },
  'POST /api/telegram/identity': { reason: 'Telegram identity verification', references: [] },
  'POST /api/line/webhook': { reason: 'Inbound LINE delivery', references: [] },
  'POST /api/telegram/webhook': { reason: 'Inbound Telegram delivery', references: [] },
  'POST /api/knowledge/entries': {
    reason: 'Knowledge publication with review',
    references: ['PUT /repos/{owner}/{repo}/contents/{path}'],
  },
  'GET /api/repository/files/download': {
    reason: 'Authorized document download',
    references: ['GET /repos/{owner}/{repo}/contents/{path}'],
  },
  'POST /api/repos/$owner/$repo/version-control': {
    reason: 'Document revisions, review and publication',
    references: [
      'POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews',
      'PUT /repos/{owner}/{repo}/pulls/{pull_number}/merge',
      'POST /repos/{owner}/{repo}/branches/{branch}/rename',
    ],
  },
}

// Scope describes the source of authority. A scope alone never suppresses an audit finding.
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

// Only registered, exact routes may have a non-GitHub counterpart after the local
// wiring and inventory checks succeed. Independent local verification is still required.
export function classifyReferenceFindings<T extends Finding>(
  findings: ReadonlyArray<T>,
  localInventoryVerified: boolean,
) {
  const referenceOnly: Array<T> = []
  const blocking: Array<T> = []
  for (const finding of findings) {
    if (
      localInventoryVerified &&
      finding.rule === 'unmapped' &&
      Object.hasOwn(routeComparison, finding.endpoint)
    )
      referenceOnly.push(finding)
    else blocking.push(finding)
  }
  return { blocking, referenceOnly }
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
  if (
    schema.additionalProperties === false &&
    shape.entries &&
    Object.entries(shape.entries).some(
      ([key, entry]) =>
        entry &&
        !['optional', 'exact_optional', 'nullish', 'undefined'].includes(entry.type) &&
        !Object.hasOwn(schema.properties ?? {}, key),
    )
  )
    return true
  // A mandatory literal outside the other object's enum rules that branch out.
  if (
    type === 'object' &&
    shape.entries &&
    Object.entries(shape.entries).some(([key, entry]) => {
      const values = schema.properties?.[key]?.enum
      return (
        entry?.type === 'literal' &&
        typeof entry.literal === 'string' &&
        values !== undefined &&
        !values.includes(entry.literal)
      )
    })
  )
    return true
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
  if (
    field === 'push_id' ||
    field === 'repository_id' ||
    field === 'id' ||
    field === 'workflow_id' ||
    field === 'workflow_run_id'
  )
    return 'representation'
  if (gitOnly.has(field)) return 'excluded'
  return Object.hasOwn(adaptations, field) ? 'adapted' : 'direct'
}
function eventPayloadMatches(spec: Spec, options: Array<Schema>, kind: Shape | undefined) {
  if (kind?.type !== 'literal' || typeof kind.literal !== 'string') return
  return options
    .map((option) => deref(spec, option))
    .filter((option) => option.title === kind.literal)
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
  if (
    actual.type === 'null' &&
    expected.nullable &&
    expected.type &&
    !expected.enum &&
    !expected.oneOf &&
    !expected.anyOf &&
    !expected.allOf
  )
    return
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
  if (
    expected.type === 'boolean' &&
    actual.type === 'literal' &&
    typeof actual.literal === 'boolean'
  ) {
    if (!expected.enum || expected.enum.includes(actual.literal)) return
    return 'unexpected boolean literal'
  }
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
    // A strict empty tuple accepts exactly []. There are no element values to check.
    if (actual.type === 'strict_tuple' && actual.items?.length === 0)
      return (expected.minItems ?? 0) > 0 ? 'array requires elements' : undefined
    if (actual.type !== 'array' || !actual.item) return 'expected array, found ' + actual.type
    if (!expected.items) return
    const gap = outputGap(spec, deref(spec, expected.items), actual.item, direct)
    return gap && '[]' + (gap.startsWith('[') ? '' : '.') + gap
  }
  if (expected.type === 'object' || expected.properties) {
    if (!actual.entries) return 'expected object, found ' + actual.type
    // Only absent Git transport metadata on a repository representation is excluded.
    // If an implementation declares one of these fields it still has to verify its shape.
    if (
      expected.additionalProperties === false &&
      Object.keys(actual.entries).some((key) => !Object.hasOwn(expected.properties ?? {}, key))
    )
      return 'unexpected field on closed object'
    const requiredFields = (expected.required ?? []).filter(
      (key) =>
        !(
          direct &&
          expected.properties &&
          ['full_name', 'owner', 'name'].every((field) =>
            Object.hasOwn(expected.properties ?? {}, field),
          ) &&
          gitOnly.has(key) &&
          !actual.entries?.[key]
        ),
    )
    const absent = requiredFields.filter(
      (k) =>
        !actual.entries?.[k] ||
        ['optional', 'exact_optional', 'nullish'].includes(actual.entries[k].type),
    )
    if (absent.length) return 'missing required ' + absent.join(',')
    for (const name of requiredFields) {
      const child = expected.properties?.[name]
      const entry = actual.entries[name]
      if (!child || !entry) return 'unverified field ' + name
      let required = deref(spec, child)
      // GitHub's PublicEvent is an unconstrained object, so payload alone cannot
      // distinguish events. In the adapted projection require the documented
      // envelope discriminator AND validate the entire matching payload.
      if (
        direct &&
        expected === spec.components.schemas.event &&
        name === 'payload' &&
        required.oneOf
      ) {
        const matches = eventPayloadMatches(spec, required.oneOf, actual.entries.type)
        if (!matches) return 'missing event discriminator'
        if (matches.length !== 1) return 'unknown or ambiguous event discriminator'
        required = matches[0]
      }
      if (
        direct &&
        (name === 'id' ||
          name === 'workflow_id' ||
          name === 'workflow_run_id' ||
          (required.type === 'integer' &&
            expected === spec.components.schemas['push-event'] &&
            (name === 'push_id' || name === 'repository_id'))) &&
        ['integer', 'number'].includes(required.type ?? '') &&
        entry.type === 'string' &&
        entry.pipe?.some((x) => x.type === 'non_empty') &&
        entry.pipe.some(
          (x) =>
            x.type === 'max_length' &&
            typeof x.requirement === 'number' &&
            Number.isSafeInteger(x.requirement) &&
            x.requirement > 0 &&
            x.requirement <= 1500,
        )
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
  const exclusions: Array<Finding> = []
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
      const scope = contractScope(route.path)
      const compareFields = scope === 'direct' || scope === 'adapted'
      const candidates = operations.filter((o) => o.endpoint === endpoint)
      const report = (rule: string, detail: string, file = route.file) => {
        issues.push({ rule, endpoint, file, detail })
      }
      let shared: ReadonlyArray<string> | undefined
      let explicit = false
      const dispatched = candidates.length > 1 || Boolean(candidates[0]?.action)
      if (dispatched && expandPath(route.path).length === 1) {
        const first = candidates[0]
        const exports = await import(pathToFileURL(resolve(first.file)).href)
        const source: Contract = exports[first.exportName]
        explicit = explicitActions(source, candidates)
        if (scope === 'direct') shared = patchFields(source, candidates)
      }
      if (dispatched && !shared && !explicit)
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
        const success = Object.keys(target.responses ?? {}).filter(
          (s) => /^2\d\d$/.test(s) || s === '302',
        )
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
          const record = (part: string, field: string, gap: string) => {
            if (!compareFields) return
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
            // An explicit refusal is a boundary decision, never evidence that the
            // capability exists. Preserve it in the detailed request inventory.
            for (const key of bodyNames) {
              const member = input.entries?.[key]
              const field = member?.type === 'optional' ? member.wrapped : member
              if (field?.type === 'never') record('request', key, 'rejected')
              if (field?.type === 'literal')
                record('request', key, 'fixed to ' + JSON.stringify(field.literal))
              if (
                field?.type === 'strict_object' &&
                field.entries &&
                !Object.keys(field.entries).length
              )
                record('request', key, 'fixed to {}')
            }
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
          const statuses =
            schema?.properties && Object.hasOwn(schema.properties, 'status')
              ? schema.properties.status.enum
              : undefined
          const ok = shapes.filter((x) => {
            const status = x.entries?.status
            return (
              !status ||
              status.literal === 'ok' ||
              (status.type === 'picklist' &&
                !!status.options?.length &&
                status.options.every((value) => statuses?.includes(value)))
            )
          })
          if (schema) {
            if (!ok.length) add('unverified', 'cannot identify success shape')
            for (const successShape of ok) {
              const actual: Shape = contract.emptySuccessObject
                ? { type: 'strict_object', entries: {} }
                : successShape
              const gap = outputGap(spec, schema, actual)
              if (gap && compareFields) {
                const inspect = (fragment: Schema, shape: Shape, prefix: string) => {
                  if ((shape.type === 'union' || shape.type === 'variant') && shape.options) {
                    for (const [index, branch] of (shape.options as ReadonlyArray<Shape>).entries())
                      inspect(fragment, branch, prefix + ':' + index)
                    return
                  }
                  const expected = deref(spec, fragment)
                  if (expected.items && shape.item)
                    inspect(expected.items, shape.item, prefix + '[]')
                  for (const option of expected.allOf ?? []) inspect(option, shape, prefix)
                  for (const mode of ['oneOf', 'anyOf'] as const) {
                    const options = expected[mode]
                    if (!options) continue
                    // Preserve all alternatives on failure, including ambiguous oneOf responses.
                    const invalid = directOutputGap(spec, expected, shape)
                    for (const [index, option] of options.entries()) {
                      if (invalid || !directOutputGap(spec, deref(spec, option), shape))
                        inspect(option, shape, prefix + '#' + index)
                    }
                  }
                  for (const key of expected.required ?? []) {
                    const member = shape.entries?.[key]
                    const child = expected.properties?.[key]
                    const mismatch =
                      member && child ? outputGap(spec, deref(spec, child), member) : 'missing'
                    if (mismatch) record('response' + prefix, key, mismatch)
                    if (mismatch && child && member?.entries) {
                      const nested = deref(spec, child)
                      const eventPayload =
                        expected === spec.components.schemas.event &&
                        key === 'payload' &&
                        nested.oneOf
                          ? eventPayloadMatches(spec, nested.oneOf, shape.entries?.type)
                          : undefined
                      inspect(
                        eventPayload?.length === 1 ? eventPayload[0] : child,
                        member,
                        prefix + '.' + key,
                      )
                    }
                  }
                }
                inspect(schema, actual, '')
                const remaining = directOutputGap(spec, schema, actual)
                if (!remaining) {
                  const excludes = fields.some(
                    (field) =>
                      field.operation === op.id &&
                      field.policy === 'excluded' &&
                      field.gap === 'missing',
                  )
                  const evidence = excludes ? exclusions : representations
                  evidence.push({
                    rule: excludes ? 'excluded' : 'representation',
                    endpoint,
                    file: op.file,
                    detail: op.id + ' ' + gap,
                  })
                } else add('response', remaining)
              } else if (gap) add('response', gap)
            }
          } else if (op.status === 302) {
            const location = response?.headers?.Location?.schema
            if (
              !location ||
              !ok.some(
                (shape) =>
                  shape.entries?.location?.type === 'string' &&
                  !outputGap(spec, location, shape.entries.location),
              )
            )
              add('unverified', 'missing redirect Location')
          } else if (op.status !== 204 && op.status !== 205)
            add('unverified', 'no JSON success schema')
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
    exclusions,
    checked,
    matched,
    issues: issues.map((issue) => ({
      ...issue,
      scope: contractScope(issue.endpoint.split(' ')[1]),
    })),
  }
}
