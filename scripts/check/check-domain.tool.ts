import { globSync, readFileSync } from 'node:fs'
import { parseSync } from 'vite'
import { ownerOf } from '../operation/operation-context-path.tool.ts'

// Track writes through named protocol parameters, including nested array updates.
// Local projection builders and anonymous work counters are not persisted roots.
interface PathNode {
  type: string
  name?: string
  object?: PathNode
  property?: PathNode
  typeAnnotation?: PathNode
}
const providerModule =
  /^(?:firebase(?:-admin)?|@firebase|@google-cloud|@line\/bot-sdk|grammy|@grammyjs|telegraf|node-telegram-bot-api|@tanstack\/(?:react-start|react-router|start-server-core|start-client-core)|react(?:-dom)?)(?:\/|$)/
const mutators = new Set([
  'push',
  'pop',
  'splice',
  'sort',
  'shift',
  'unshift',
  'reverse',
  'fill',
  'copyWithin',
])
function parameterWrite(
  node: PathNode & { operator?: string; left?: PathNode; argument?: PathNode; callee?: PathNode },
  parameters: Set<string>,
) {
  let target: PathNode | undefined
  if (node.type === 'AssignmentExpression') target = node.left
  if (
    node.type === 'UpdateExpression' ||
    (node.type === 'UnaryExpression' && node.operator === 'delete')
  )
    target = node.argument
  if (node.type === 'CallExpression' && mutators.has(node.callee?.property?.name ?? ''))
    target = node.callee?.object
  if (target?.type !== 'MemberExpression') return
  while (target?.type === 'MemberExpression') target = target.object
  return target?.name && parameters.has(target.name) ? target.name : undefined
}

export function inspectLayer(file: string, text: string) {
  const parsed = parseSync(file, text)
  const errors = parsed.errors.map((e) => e.message)
  const application = file.includes('/application/') || file.includes('/ports/')
  const domain = file.includes('/domain/')
  const role = file.split('.').at(-2)
  const bodies: Array<string> = []
  let functions = 0,
    branches = 0
  if (!ownerOf(file)) errors.push('invalid owner or role')
  // Commands describe intent. Stored snapshots must be read-only at the public boundary.
  if (domain && ['aggregate', 'entity', 'vo', 'event'].includes(role ?? '')) {
    for (const item of parsed.program.body) {
      if (item.type !== 'ExportNamedDeclaration') continue
      const alias = item.declaration
      if (
        alias?.type !== 'TSTypeAliasDeclaration' ||
        /(Command|Change|Intent|Input|Decision)$/.test(alias.id.name)
      )
        continue
      const pending = [alias.typeAnnotation]
      while (pending.length) {
        const node = pending.pop()
        if (node?.type === 'TSUnionType' || node?.type === 'TSIntersectionType')
          pending.push(...node.types)
        if (
          node?.type === 'TSTypeLiteral' &&
          node.members.some((member) => member.type === 'TSPropertySignature' && !member.readonly)
        )
          errors.push('mutable state ' + alias.id.name)
      }
    }
  }
  function visit(value: unknown, bindings = new Set<string>()) {
    let parameters = bindings
    if (!value || typeof value !== 'object') return
    if ('type' in value) {
      const node = value as {
        type: string
        typeName?: { name?: string; left?: PathNode; right?: PathNode }
        async?: boolean
        operator?: string
        left?: PathNode
        argument?: PathNode
        params?: Array<PathNode>
        source?: { value: string }
        body?: { start: number; end: number }
        callee?: PathNode & {
          type: string
          name?: string
          object?: { name?: string }
          property?: { name?: string }
        }
        arguments?: Array<unknown>
      }
      if (application) {
        const source = node.source?.value
        if (typeof source === 'string' && providerModule.test(source))
          errors.push('provider dependency ' + source)
        if (node.type === 'TSTypeReference') {
          const ref = node.typeName
          const name = ref?.left?.name === 'globalThis' ? ref.right?.name : ref?.name
          if (name === 'Request' || name === 'Response') errors.push('transport type ' + name)
        }
      }
      if (node.params && Array.isArray(node.params)) {
        parameters = new Set(bindings)
        for (const param of node.params) {
          if (!param.name) continue
          if (param.typeAnnotation?.typeAnnotation?.type === 'TSTypeReference')
            parameters.add(param.name)
          else parameters.delete(param.name)
        }
      }
      const write = parameterWrite(node, parameters)
      if (write) errors.push('direct parameter mutation ' + write)
      if (['IfStatement', 'ConditionalExpression', 'SwitchCase'].includes(node.type)) branches++
      if (
        ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type)
      )
        functions++
      if (node.type === 'FunctionDeclaration' && node.body) {
        const body = text.slice(node.body.start, node.body.end).replace(/\s+/g, ' ')
        if (body.length >= 60) bodies.push(body)
      }
      if (domain) {
        if (node.type === 'ImportExpression' || node.type === 'AwaitExpression' || node.async)
          errors.push('async effect in domain')
        if (
          node.source &&
          !node.source.value.startsWith('./') &&
          !node.source.value.startsWith('../../../core/')
        )
          errors.push('external dependency ' + node.source.value)
        if (node.type === 'CallExpression' || node.type === 'NewExpression') {
          const c = node.callee
          const target = c?.name ?? c?.object?.name + '.' + c?.property?.name
          if (
            [
              'require',
              'fetch',
              'Date.now',
              'Math.random',
              'crypto.randomUUID',
              'setTimeout',
              'setInterval',
            ].includes(target) ||
            (target === 'Date' && (node.type === 'CallExpression' || !node.arguments?.length))
          )
            errors.push('implicit effect ' + target)
        }
      }
    }
    for (const child of Object.values(value)) visit(child, parameters)
  }
  visit(parsed.program)
  if (domain && role === 'repository' && functions)
    errors.push('repository contains implementation')
  if (
    domain &&
    !functions &&
    ['aggregate', 'policy', 'specification', 'service', 'factory'].includes(role ?? '')
  )
    errors.push('missing behavior')
  return { errors, bodies, branches, lines: text.split('\n').filter((line) => line.trim()).length }
}

if (import.meta.main) {
  for (const layer of ['domain', 'application', 'ports/inbound', 'ports/outbound', 'contracts']) {
    const paths = globSync('src/contexts/*/' + layer + '/*.ts').sort()
    const seen = new Map<string, string>()
    let branches = 0,
      lines = 0,
      duplicates = 0
    for (const file of paths) {
      const result = inspectLayer(file, readFileSync(file, 'utf8'))
      branches += result.branches
      lines += result.lines
      for (const body of result.bodies) {
        const prior = seen.get(body)
        if (prior) {
          duplicates++
          if (layer === 'application' || layer.startsWith('ports/'))
            result.errors.push('duplicate function body with ' + prior)
        }
        seen.set(body, file)
      }
      if (result.errors.length) {
        console.error(file, ...result.errors)
        process.exitCode = 1
      }
    }
    console.log(layer, {
      files: paths.length,
      lines,
      branches,
      duplicates,
      outputPorts: paths.filter((p) => p.endsWith('.out-port.ts')).length,
    })
  }
}
