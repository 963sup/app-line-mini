import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ContractMetadata, readApiRoutes } from './operation-contracts.tool.ts'

type Shape = {
  type: string
  entries?: Partial<Record<string, Shape>>
  options?: ReadonlyArray<unknown>
  pipe?: ReadonlyArray<{ type: string; requirement?: unknown }>
  wrapped?: Shape
  literal?: unknown
}
type Contract = {
  operationId?: string
  http: { method: string; path: string; status: number }
  input: Shape
  output?: Shape
  patchFields?: ReadonlyArray<string>
  actions?: Record<string, { operationId: string; input: Shape; output?: Shape }>
}
type Route = ReturnType<typeof readApiRoutes> extends Generator<infer T> ? T : never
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
export function bodyKeys(shape: Shape) {
  return variants(shape).flatMap(({ entries }) =>
    Object.keys(
      entries?.resource && entries.body?.entries ? entries.body.entries : (entries ?? {}),
    ),
  )
}

type Candidate = Pick<ContractMetadata, 'file' | 'exportName' | 'endpoint' | 'action' | 'id'>
function completeUnion(contract: Pick<Contract, 'input' | 'actions'>, ops: Array<Candidate>) {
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
    new Set(Object.values(actions).map((action) => action.input)).size === ops.length &&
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
export function explicitActions(
  contract: Pick<Contract, 'input' | 'actions'>,
  ops: Array<Candidate>,
) {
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
export function patchFields(contract: Omit<Contract, 'http'>, ops: Array<Candidate>) {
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

/** Protocol endpoints have no Valibot operation. Only the checked inventory can admit them. */
export async function auditDispatch(
  routes: Array<Route>,
  operations: Array<ContractMetadata>,
  protocols: ReadonlySet<string> = new Set(),
) {
  const issues: Array<{ endpoint: string; rule: string }> = []
  const mounted = new Set<string>()
  for (const route of routes)
    for (const handler of route.handlers.properties) {
      const endpoint = String(handler.key?.name ?? handler.key?.value) + ' ' + route.path
      if (mounted.has(endpoint)) issues.push({ endpoint, rule: 'duplicate' })
      mounted.add(endpoint)
      const ops = operations.filter((o) => o.endpoint === endpoint)
      const first = ops.at(0)
      if (!first) {
        if (!protocols.has(endpoint)) issues.push({ endpoint, rule: 'unregistered' })
        continue
      }
      if (protocols.has(endpoint)) issues.push({ endpoint, rule: 'protocol-conflict' })
      const mod = await import(pathToFileURL(resolve(first.file)).href)
      const source: Contract | undefined = mod[first.exportName]
      if (!source?.http || source.http.method + ' ' + source.http.path !== endpoint) {
        issues.push({ endpoint, rule: 'contract' })
        continue
      }
      if (
        (source.actions || ops.length > 1 || first.action) &&
        (expandPath(route.path).length !== 1 ||
          !(explicitActions(source, ops) || patchFields(source, ops)))
      ) {
        issues.push({ endpoint, rule: 'dispatch' })
        continue
      }
      for (const op of ops) {
        const action = op.action ? source.actions?.[op.action] : undefined
        const input = action?.input ?? source.input
        const output = action?.output ?? source.output
        if (
          (!source.actions && op.id !== source.operationId) ||
          op.status !== source.http.status ||
          !input.type ||
          ['unknown', 'any', 'never'].includes(input.type) ||
          !output?.type ||
          ['unknown', 'any', 'never'].includes(output.type)
        )
          issues.push({ endpoint, rule: 'boundary' })
        if (
          output &&
          op.status === 302 &&
          !variants(output).some((x) => x.entries?.location?.type === 'string')
        )
          issues.push({ endpoint, rule: 'redirect' })
      }
    }
  for (const { endpoint } of operations)
    if (endpoint && !mounted.has(endpoint)) issues.push({ endpoint, rule: 'unmounted' })
  return issues
}
