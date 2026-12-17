import type { parseSync } from 'vite'

/** Explicit named re-exports include named namespaces, never anonymous wildcard exports. */
export function isNamedReexportsOnly(program: ReturnType<typeof parseSync>['program']) {
  return (
    program.body.length > 0 &&
    program.body.every(
      (statement) =>
        (statement.type === 'ExportAllDeclaration' && Boolean(statement.exported)) ||
        (statement.type === 'ExportNamedDeclaration' && Boolean(statement.source)),
    )
  )
}

export function checkContextCycles(edges: ReadonlyMap<string, ReadonlySet<string>>) {
  const done = new Set<string>()
  const active = new Set<string>()

  function visit(file: string) {
    if (done.has(file)) return
    if (active.has(file)) {
      const path = [...active]
      const loop = [...path.slice(path.indexOf(file)), file]
      throw new Error('循環依賴 ' + loop.join(' → '))
    }
    active.add(file)
    for (const dependency of edges.get(file) ?? []) visit(dependency)
    active.delete(file)
    done.add(file)
  }

  for (const file of edges.keys()) visit(file)
}

type ModuleReference = {
  value?: unknown
  start?: number
  kind: string
  typeOnly?: boolean
  glob?: boolean
}

export function* references(value: unknown): Generator<ModuleReference> {
  if (!value || typeof value !== 'object') return
  const node = value as Record<string, unknown>
  switch (node.type) {
    case 'ImportDeclaration':
    case 'ExportAllDeclaration':
    case 'ExportNamedDeclaration':
    case 'ImportExpression':
    case 'TSImportType':
      if (node.source) {
        const typeOnly =
          node.type === 'TSImportType' ||
          node.importKind === 'type' ||
          node.exportKind === 'type' ||
          (Array.isArray(node.specifiers) &&
            node.specifiers.length > 0 &&
            node.specifiers.every(
              (entry) => entry.importKind === 'type' || entry.exportKind === 'type',
            ))
        yield { ...node.source, kind: node.type, ...(typeOnly && { typeOnly }) }
      }
      break
    case 'TSExternalModuleReference':
      yield { ...(node.expression as object), kind: node.type }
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
          yield {
            value: argument?.value,
            start: argument?.start,
            kind: 'import.meta.glob',
            glob: true,
          }
        }
      }
      if ((node.callee as { name?: string }).name === 'require' && Array.isArray(node.arguments))
        yield { ...node.arguments[0], kind: 'require' }
  }
  for (const child of Object.values(node)) yield* references(child)
}

/** Find a shortest violating path from any entry in the supplied runtime graph. */
export function loadingBoundaryViolation(
  roots: ReadonlyArray<string>,
  edges: ReadonlyMap<string, ReadonlySet<string>>,
  forbidden: (file: string) => boolean,
  terminal: (file: string) => boolean = () => false,
): Array<string> | undefined {
  const queue = roots.map((root) => [root])
  const seen = new Set<string>()
  for (const path of queue) {
    const file = path.at(-1)!
    if (seen.has(file)) continue
    seen.add(file)
    if (forbidden(file)) return path
    if (!terminal(file)) for (const child of edges.get(file) ?? []) queue.push([...path, child])
  }
}
