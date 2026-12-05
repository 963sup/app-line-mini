import { relative } from 'node:path'

// Resolve relative and @/ targets against the proposed source tree, including TypeScript's
// NodeNext extension substitution and the bundler's extensionless directory entry points.
export function referencedModule(target: string, exists: (file: string) => boolean) {
  const stem = target.replace(/\.(?:[cm]?js|jsx)$/, '')
  const extensions = target.endsWith('.mjs')
    ? ['.mts']
    : target.endsWith('.cjs')
      ? ['.cts']
      : ['.ts', '.tsx']
  const candidates = [target, ...extensions.map((ext) => stem + ext)]
  if (stem === target) candidates.push(target + '/index.ts', target + '/index.tsx')
  return candidates.find(exists)
}

export function checkModuleCycles(edges: ReadonlyMap<string, ReadonlySet<string>>) {
  const done = new Set<string>()
  const active = new Set<string>()

  function visit(file: string) {
    if (done.has(file)) return
    if (active.has(file)) {
      const path = [...active]
      const loop = [...path.slice(path.indexOf(file)), file]
      throw new Error('循環依賴 ' + loop.map((step) => relative('.', step)).join(' → '))
    }
    active.add(file)
    for (const dependency of edges.get(file) ?? []) visit(dependency)
    active.delete(file)
    done.add(file)
  }

  for (const file of edges.keys()) visit(file)
}
