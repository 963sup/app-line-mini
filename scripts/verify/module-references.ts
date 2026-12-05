export function* references(value: unknown): Generator<unknown> {
  if (!value || typeof value !== 'object') return
  const node = value as Record<string, unknown>
  switch (node.type) {
    case 'ImportDeclaration':
    case 'ExportAllDeclaration':
    case 'ExportNamedDeclaration':
    case 'ImportExpression':
      if (node.source) yield node.source
      break
    case 'TSImportType':
      if (node.source) yield { ...(node.source as object), typeOnly: true }
      break
    case 'TSExternalModuleReference':
      yield node.expression
      break
    case 'CallExpression':
      {
        const callee = node.callee as {
          object?: { type?: string; meta?: { name?: string }; property?: { name?: string } }
          property?: { name?: string; value?: string }
        }
        if (
          callee.object?.type === 'MetaProperty' &&
          callee.object.meta?.name === 'import' &&
          (callee.property?.name ?? callee.property?.value) === 'glob'
        ) {
          const argument = Array.isArray(node.arguments) ? node.arguments[0] : undefined
          yield { value: argument?.value, start: node.start, glob: true }
        }
      }
      if ((node.callee as { name?: string }).name === 'require' && Array.isArray(node.arguments))
        yield node.arguments[0]
  }
  for (const child of Object.values(node)) yield* references(child)
}
