import { validModulePath } from '../check/check-naming.tool.ts'
import { layerRoot, operationFile, ownerOf } from './operation-context-path.tool.ts'
import {
  closeSync,
  existsSync,
  ftruncateSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import {
  adapterDirectory,
  contractExportName,
  inspectOperationWiring,
  isNewOperationId,
  property,
  readOperationContracts,
  syntax,
} from './operation-contracts.tool.ts'
import { format } from 'oxfmt'
import config from '../../oxfmt.config.ts'

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    transport: { type: 'string' },
    id: { type: 'string' },
    authentication: { type: 'string' },
    status: { type: 'string' },
    module: { type: 'string' },
    method: { type: 'string' },
    'rpc-method': { type: 'string' },
    path: { type: 'string' },
    'dry-run': { type: 'boolean' },
  },
})
const [context, operation] = positionals
const name = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
if (positionals.length !== 2 || !name.test(context) || !name.test(operation))
  throw new Error('Specify a context and operation in kebab-case')
const root = realpathSync('src')
const contextDir = resolve(layerRoot(context))
if (realpathSync(contextDir) !== contextDir) throw new Error('Expected local context')
const mode = values.transport
if (!mode || !['rpc', 'http', 'both'].includes(mode)) throw new Error('Invalid transport')
const http = mode !== 'rpc'
const rpcMethod = values['rpc-method'] ?? 'POST'
if (!['GET', 'POST'].includes(rpcMethod) || (mode === 'http' && values['rpc-method'] !== undefined))
  throw new Error('--rpc-method requires rpc or both and accepts GET or POST')
const { method, path } = values
if (
  http &&
  (!method ||
    !['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].includes(method) ||
    !path ||
    !/^\/api(?:\/(?:[a-z][a-zA-Z0-9]*(?:-[a-z0-9]+)*|\$[a-z][a-zA-Z0-9_]*))+$/.test(path) ||
    !validModulePath('src/interfaces/routes' + path + '/route.ts'))
)
  throw new Error('Specify --method and a resource --path under /api')
if (!http && (method || path)) throw new Error('HTTP options require HTTP transport')
const id = values.id
const operations = readOperationContracts()
const owned = operations.find((entry) => entry.id === id)
if (!id || (!owned && !isNewOperationId(context, id)))
  throw new Error('Specify --id=context.resource.action')
const authentication = values.authentication
if (authentication !== 'anonymous-allowed' && authentication !== 'required')
  throw new Error('Specify --authentication=anonymous-allowed|required')
if (http ? !/^2[0-9]{2}$/.test(values.status ?? '') : values.status !== undefined)
  throw new Error('Specify --status=2xx only with HTTP transport')
const businessModule = values.module ?? context
if (!name.test(businessModule)) throw new Error('Specify a business module in kebab-case')
if (['common', 'utils', 'helpers', 'misc', 'shared'].includes(businessModule))
  throw new Error('Specify a module with a specific business responsibility')
const exportName = contractExportName(operation)
const contract = resolve(contextDir, 'contracts', operationFile(context, businessModule, operation))
if (ownerOf(relative(process.cwd(), contract)) !== context)
  throw new Error('Invalid operation name or capability')
const transport = adapterDirectory(context, businessModule)
const rpc = resolve(
  contextDir,
  'adapters/inbound/functions',
  transport,
  businessModule,
  operation + '.functions.ts',
)
const handler = resolve(
  contextDir,
  'adapters/inbound/http',
  transport,
  businessModule,
  operation + '.http.server.ts',
)
const test = resolve(
  'tests/contracts',
  context,
  businessModule,
  context + '-' + operation + '.test.ts',
)
function importPath(from: string, to: string) {
  const targetPath = relative(dirname(from), to)
  return targetPath.startsWith('.') ? targetPath : './' + targetPath
}
const files = new Map<string, string>()
const originals = new Map<string, string>()
if (owned && resolve(owned.file) !== contract) throw new Error('Duplicate operationId: ' + id)
if (owned && owned.authentication !== authentication) throw new Error('Conflicting authentication')
const endpoint = method + ' ' + path
if (http && operations.some((entry) => entry.endpoint === endpoint && entry.file !== owned?.file))
  throw new Error('Duplicate HTTP endpoint: ' + endpoint)
if (owned?.action && ((http && !owned.endpoint) || (mode !== 'http' && !existsSync(rpc))))
  throw new Error(
    'Action dispatch requires explicit transport mapping: ' + owned.file + '#' + owned.action,
  )
if (http && owned?.endpoint && owned.endpoint !== endpoint)
  throw new Error('Conflicting HTTP endpoint')
const metadata = http
  ? `  http: { method: '${method}', path: '${path}', status: ${values.status} },\n`
  : ''
files.set(
  contract,
  `import * as v from 'valibot'
import type { OperationContract } from '${importPath(contract, resolve(root, 'core/operation/operation-contract.core.ts'))}'

export const ${exportName} = {
  operationId: '${id}',
  authentication: '${authentication}',
  input: v.never(),
  output: v.never(),
${metadata}} as const satisfies OperationContract
`,
)
if (mode !== 'http')
  files.set(
    rpc,
    `import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '${importPath(rpc, resolve(root, 'infrastructure/http/middleware/http-server-function-middleware.adapter.ts'))}'
import { ${exportName} } from '${importPath(rpc, contract)}'

export const run = createServerFn({ method: '${rpcMethod}' }).middleware([operationResponse]).validator(${exportName}.input).handler(() => {
  throw new Error('Operation is not implemented')
})
`,
  )
if (http && path) {
  files.set(
    handler,
    `/** @publicHttpRoute ${path} */\nexport function ${method}() {\n  return new Response(null, { status: 404 })\n}\n`,
  )
  const route = resolve(root, 'interfaces/routes', path.slice(1), 'route.ts')
  const params = new Set<string>()
  let parent = resolve(root, 'interfaces/routes/api')
  for (const segment of path.slice('/api/'.length).split('/')) {
    if (segment.startsWith('$')) {
      if (params.has(segment)) throw new Error('Repeated route parameter: ' + segment)
      params.add(segment)
      if (existsSync(parent)) {
        const sibling = readdirSync(parent).find(
          (entry) => entry.startsWith('$') && entry !== segment,
        )
        if (sibling) throw new Error('Use the existing route parameter: ' + sibling)
      }
    }
    parent = resolve(parent, segment)
  }
  const existing = ['route.ts', 'route.tsx', 'index.ts', 'index.tsx']
    .map((file) => resolve(dirname(route), file))
    .find(existsSync)
  if (existing) {
    const ast = syntax(existing)
    const calls = ast.filter(
      (node) =>
        node.type === 'CallExpression' &&
        node.callee?.callee?.name === 'createFileRoute' &&
        node.callee.arguments?.[0]?.value === path,
    )
    const handlers = property(property(calls[0]?.arguments?.[0], 'server'), 'handlers')
    if (
      calls.length !== 1 ||
      handlers?.type !== 'ObjectExpression' ||
      handlers.properties.some((item) => item.type !== 'Property' || item.computed)
    )
      throw new Error('Unsupported existing Route: ' + existing)
    if (owned?.endpoint) {
      const local = property(handlers, method)?.name
      const expected = handler
      const wired = ast.some(
        (node) =>
          node.type === 'ImportDeclaration' &&
          resolve(dirname(existing), node.source.value).replace(/\.ts$/, '') ===
            expected.slice(0, -3) &&
          node.specifiers.some(
            (spec) => spec.local.name === local && spec.imported?.name === method,
          ),
      )
      if (!wired || !existsSync(expected))
        throw new Error('Cannot verify route handler: ' + existing)
    } else {
      if (
        property(handlers, method) ||
        ast.some((node) => node.type === 'Identifier' && node.name === method)
      )
        throw new Error('Conflicting route handler: ' + method)
      const original = readFileSync(existing, 'utf8')
      originals.set(existing, original)
      const offset = handlers.start + 1
      files.set(
        existing,
        `import { ${method} } from '${importPath(existing, handler)}'\n` +
          original.slice(0, offset) +
          method +
          ', ' +
          original.slice(offset),
      )
    }
  } else {
    if (owned?.endpoint) throw new Error('Missing registered route: ' + route)
    files.set(
      route,
      `import { createFileRoute } from '@tanstack/react-router'
import { ${method} } from '${importPath(route, handler)}'
export const Route = createFileRoute('${path}')({ server: { handlers: { ${method} } } })
`,
    )
  }
}
files.set(
  test,
  `import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as v from 'valibot'
import { ${exportName} } from '${importPath(test, contract)}'

${
  http
    ? `import { ${method} } from '${importPath(test, handler)}'

test('unfinished HTTP operation is unavailable', () => {
  assert.equal(${method}().status, 404)
})

`
    : ''
}test('unfinished operation rejects input', () => {
  assert.equal(v.safeParse(${exportName}.input, {}).success, false)
})
`,
)
if (owned) {
  const file = resolve(owned.file)
  files.delete(file)
  files.delete(test)
  if (http) {
    const object = syntax(file).find(
      (node) => node.type === 'ObjectExpression' && property(node, 'operationId')?.value === id,
    )
    if (owned.endpoint) {
      if (owned.status !== Number(values.status)) throw new Error('Conflicting HTTP status')
      files.delete(handler)
    } else {
      if (!owned.placeholder) {
        if (path?.includes('$')) throw new Error('Route parameters require explicit input mapping')
        const binding = inspectOperationWiring(owned, true)
        if (!binding) throw new Error('Missing shared composition: ' + owned.file)
        const secured = authentication === 'required'
        files.set(
          handler,
          `/** @publicHttpRoute ${path} */
import { contractJsonEndpoint } from '${importPath(handler, resolve(root, 'infrastructure/http/response/http-json-endpoint.server.ts'))}'
import { ${owned.exportName} } from '${importPath(handler, contract)}'
import { ${binding.symbol} as invoke } from '${importPath(handler, binding.module)}'
${secured ? `import { withPrincipal } from '${importPath(handler, resolve(root, 'bootstrap/bootstrap-public.server.ts'))}'` : ''}
export function ${method}({ request }: { request: Request }) {
  return contractJsonEndpoint(request, ${owned.exportName}, ${secured ? '(data) => withPrincipal(request, data, invoke)' : 'invoke'})
}`,
        )
      }
      if (!object) throw new Error('Missing contract object')
      const original = readFileSync(file, 'utf8')
      originals.set(file, original)
      files.set(
        file,
        original.slice(0, object.start + 1) + '\n' + metadata + original.slice(object.start + 1),
      )
    }
  }
  if (files.has(rpc) && existsSync(rpc)) {
    const declarations = syntax(rpc).filter(
      (node) => node.type === 'CallExpression' && node.callee?.name === 'createServerFn',
    )
    if (declarations.length !== 1)
      throw new Error('Cannot identify a unique RPC declaration: ' + rpc)
    if (
      values['rpc-method'] &&
      property(declarations[0].arguments?.[0], 'method')?.value !== rpcMethod
    )
      throw new Error('Conflicting RPC method')
    files.delete(rpc)
  } else if (files.has(rpc) && !owned.placeholder) {
    const binding = inspectOperationWiring(owned, true)
    if (!binding) throw new Error('Missing shared composition: ' + owned.file)
    const secured = authentication === 'required'
    files.set(
      rpc,
      `import { createServerFn } from '@tanstack/react-start'
import * as v from 'valibot'
import { operationResponse } from '${importPath(rpc, resolve(root, 'infrastructure/http/middleware/http-server-function-middleware.adapter.ts'))}'
import { ${owned.exportName} } from '${importPath(rpc, contract)}'
import { ${binding.symbol} as invoke } from '${importPath(rpc, binding.module)}'
${secured ? `import { getRequest } from '@tanstack/react-start/server'\nimport { withPrincipal } from '${importPath(rpc, resolve(root, 'bootstrap/bootstrap-public.server.ts'))}'` : ''}
export const run = createServerFn({method:'${rpcMethod}'}).middleware([operationResponse]).validator(v.parser(${exportName}.input)).handler(async ({data}) => v.parse(${exportName}.output, await ${secured ? 'withPrincipal(getRequest(),data,invoke)' : 'invoke(data)'}))
`,
    )
  }
  if (!owned.placeholder && files.size === 0) inspectOperationWiring(owned)
  console.log('reuse', relative(process.cwd(), file))
}
for (const file of files.keys()) {
  let parent = dirname(file)
  while (!existsSync(parent)) parent = dirname(parent)
  if (
    lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink() ||
    realpathSync(parent) !== parent ||
    (existsSync(file) && (!originals.has(file) || realpathSync(file) !== file))
  )
    throw new Error('Conflict: ' + file)
  console.log(relative(process.cwd(), file))
}
const formattedFiles = await Promise.all(
  [...files].map(async ([file, content]) => {
    const { code, errors } = await format(file, content, config)
    if (errors.length)
      throw new Error(file + ': ' + errors.map((error) => error.message).join('\n'))
    return [file, code] as const
  }),
)
if (!values['dry-run']) {
  const touched: Array<string> = []
  const directories: Array<string> = []
  try {
    for (const [file, content] of formattedFiles) {
      const missing: Array<string> = []
      for (let dir = dirname(file); !existsSync(dir); dir = dirname(dir)) missing.push(dir)
      for (const dir of missing.reverse()) {
        mkdirSync(dir)
        directories.push(dir)
      }
      const previous = originals.get(file)
      const descriptor = openSync(file, previous === undefined ? 'wx' : 'r+')
      try {
        if (previous !== undefined && readFileSync(file, 'utf8') !== previous)
          throw new Error('Changed during scaffold: ' + file)
        touched.push(file)
        writeFileSync(descriptor, content)
        ftruncateSync(descriptor, Buffer.byteLength(content))
      } finally {
        closeSync(descriptor)
      }
    }
  } catch (error) {
    for (const file of touched.reverse()) {
      if (originals.has(file)) writeFileSync(file, originals.get(file)!)
      else unlinkSync(file)
    }
    for (const dir of directories.reverse()) rmdirSync(dir)
    throw error
  }
}
