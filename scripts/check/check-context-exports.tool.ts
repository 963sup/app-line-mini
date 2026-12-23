import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseSync } from 'vite'

// A public surface must have a named consumer. Keep browser, composition and
// storage audiences separate even where two audiences use the same type.
export function checkContextExports(files: Array<string>) {
  const used = new Set<string>()
  const forwarded = new Set<string>()
  const ports = new Set<string>()
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    if (
      !/(?:\.api|\.(?:in|out)-port)\b/.test(text) &&
      !file.endsWith('.api.ts') &&
      !file.endsWith('-port.ts')
    )
      continue
    const port = file.startsWith('src/contexts/') && file.endsWith('-port.ts')
    if (port) ports.add(resolve(file))
    const parsed = parseSync(file, text)
    assert.equal(parsed.errors.length, 0, file)
    for (const node of parsed.program.body) {
      if (port) assert.notEqual(node.type, 'ExportAllDeclaration', file)
      if (port && node.type === 'ExportNamedDeclaration')
        assert(node.declaration, 'Forwarding port: ' + file)
      if (file.endsWith('.api.ts'))
        assert.notEqual(node.type, 'ExportAllDeclaration', 'Wildcard export: ' + file)
      if (node.type !== 'ImportDeclaration' && node.type !== 'ExportNamedDeclaration') continue
      if (!node.source) continue
      const path = node.source.value
      const target = resolve(
        path.startsWith('@/') ? 'src' : dirname(file),
        path.replace(/^@\//, '').replace(/\.ts$/, '') + '.ts',
      )
      for (const spec of node.specifiers) {
        if (spec.type !== 'ExportSpecifier' && spec.type !== 'ImportSpecifier') continue
        if (file.endsWith('.api.ts') && spec.type === 'ExportSpecifier') {
          assert(spec.exported.type === 'Identifier', file)
          forwarded.add(resolve(file) + '#' + spec.exported.name)
        }
        const id = spec.type === 'ImportSpecifier' ? spec.imported : spec.local
        if (id.type === 'Identifier') used.add(target + '#' + id.name)
        used.add(target)
      }
    }
  }
  const stale = [...ports, ...forwarded].filter((item) => !used.has(item))
  assert.deepEqual(stale, [], 'Unused ports or contract exports')
}
