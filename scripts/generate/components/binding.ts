import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { checkComponentTypes } from './compiler.ts'
import { parseSync } from 'vite'
import { assertSafeTarget, planComponent, type ComponentOwner } from './plan.ts'

type ComponentPlan = ReturnType<typeof planComponent>

export function renderBoundAdapter(
  adapter: ComponentPlan,
  port: ComponentPlan,
  portKind: string,
  portSource = port.source,
): string {
  const binding = adapter.definition.implementsPort
  assert.ok(binding && binding.kind === portKind, adapter.path + ' 無法實作 ' + portKind)
  const { program } = parseSync(adapter.path, adapter.source)
  const declaration = program.body.find(
    (node) =>
      node.type === 'ExportNamedDeclaration' &&
      node.declaration?.type === 'FunctionDeclaration' &&
      node.declaration.id?.name === 'create' + adapter.symbol,
  )
  assert.ok(
    declaration?.type === 'ExportNamedDeclaration' &&
      declaration.declaration?.type === 'FunctionDeclaration' &&
      declaration.declaration.body,
    '找不到 Adapter 工廠：' + adapter.path,
  )
  const factory = declaration.declaration
  const body = declaration.declaration.body.start
  const args = Object.entries(binding.typeArguments)
  let signature = adapter.source.slice(0, body).trimEnd()
  let output = 'BoundPort<' + args.map(([name]) => name).join(', ') + '>'
  const reference = posix.relative(posix.dirname(adapter.path), port.path)
  let imports = `import type { ${port.symbol} as BoundPort } from '${reference}'\n\n`
  const concrete = parseSync(port.path, portSource).program.body.some((statement) => {
    const decl = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
    return (
      (decl?.type === 'TSTypeAliasDeclaration' || decl?.type === 'TSInterfaceDeclaration') &&
      decl.id.name === port.symbol &&
      !decl.typeParameters
    )
  })
  if (concrete) {
    // The port fixes its input/output. Only wire/row types are still chosen by the factory caller.
    const generics = factory.typeParameters
    assert.ok(generics, '缺少 Adapter 泛型：' + adapter.path)
    const remaining = generics.params.filter(
      (param) => !Object.hasOwn(binding.typeArguments, param.name.name),
    )
    const wireTypes = remaining.map((param) => adapter.source.slice(param.start, param.end))
    signature =
      signature.slice(0, generics.start) +
      (wireTypes.length ? '<' + wireTypes.join(', ') + '>' : '') +
      signature.slice(generics.end)
    imports += args.map(([name, inferred]) => 'type ' + name + ' = ' + inferred).join('\n') + '\n\n'
    output = 'BoundPort'
  }
  return imports + signature + ': ' + output + ' ' + adapter.source.slice(body)
}

export function bindComponent(
  scope: ComponentOwner,
  owner: string,
  kind: string,
  name: string,
  portKind: string,
  portName: string,
) {
  const adapter = planComponent(scope, owner, kind, name)
  const port = planComponent(scope, owner, portKind, portName)
  assertSafeTarget(port.path)
  assertSafeTarget(adapter.path)
  const portSource = existsSync(port.path) ? readFileSync(port.path, 'utf8') : port.source
  const source = renderBoundAdapter(adapter, port, portKind, portSource)
  const files = new Map([
    [port.path, portSource],
    [adapter.path, source],
  ])
  checkComponentTypes(files, [adapter.path], '輸出 Adapter 與 Port 的型別不符：' + adapter.path)
  return files
}
