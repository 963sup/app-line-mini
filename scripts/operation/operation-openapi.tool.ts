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
  pipe?: ReadonlyArray<{ type: string }>
  wrapped?: Shape
  item?: Shape
  literal?: unknown
}
type Contract = {
  input: Shape
  output?: Shape
  actions?: Record<string, { input: Shape; output?: Shape }>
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
export function outputGap(spec: Spec, expected: Schema, actual: Shape): string | undefined {
  if ((actual.type === 'union' || actual.type === 'variant') && actual.options) {
    for (const option of actual.options as Array<Shape>) {
      const gap = outputGap(spec, expected, option)
      if (gap) return gap
    }
    return
  }
  if (actual.type === 'nullable' && actual.wrapped) {
    if (!expected.nullable) return 'unexpected nullable response'
    return outputGap(spec, expected, actual.wrapped)
  }
  if (expected.allOf) {
    for (const part of expected.allOf) {
      const gap = outputGap(spec, deref(spec, part), actual)
      if (gap) return 'allOf ' + gap
    }
  }
  for (const mode of ['oneOf', 'anyOf'] as const) {
    const options = expected[mode]?.map((x) => deref(spec, x))
    if (!options) continue
    const gaps = options.map((x) => outputGap(spec, x, actual))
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
    const gap = outputGap(spec, deref(spec, expected.items), actual.item)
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
      const gap = outputGap(spec, deref(spec, child), entry)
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
      if (candidates.length > 1) report('dispatch', candidates.map((o) => o.id).join(', '))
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
          report('unmapped', path)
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
          const missing = queryGaps(query, input)
          if (missing.length) add('query', 'not declared at boundary: ' + missing.join(','))
          if (body) {
            const fields = Object.keys(body.properties ?? {})
            const wire = bodyKeys(input)
            const absent = fields.filter((k) => !wire.includes(k))
            if (
              !fields.length ||
              (wire.includes('body') && !body.properties?.body) ||
              input.entries?.body?.type === 'unknown'
            )
              add('request-unverified', 'provide a verifiable wire body schema')
            else if (absent.length) add('request', 'undeclared body fields: ' + absent.join(','))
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
              if (gap) add('response', gap)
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
  return { revision, checked, matched, issues }
}
