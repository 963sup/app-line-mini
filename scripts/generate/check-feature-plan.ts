import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { checkComponentTypes } from './components/compiler.ts'
import { parseSync } from 'vite'
import { verifyArchitecture } from '../verify/architecture.ts'
import { endpoint, key, plannedComponents, type Decision } from './feature-plan.ts'

// File-route IDs include pathless layouts and index suffixes that share a public URL.
const routeShape = (path: string) =>
  '/' +
  path
    .split('/')
    .filter((segment) => segment && !segment.startsWith('_') && !/^\(.+\)$/.test(segment))
    .join('/')
    .replace(/\$[a-z][a-zA-Z0-9]*/g, '$')

export function checkFeaturePlan(
  decision: Decision,
  generated: ReadonlyMap<string, string>,
  changes: ReadonlyMap<string, string>,
  removed: readonly string[] = [],
) {
  const operation = key(decision)
  const reused = new Set(Object.values(decision.reuse ?? {}))
  if (decision.pageLayout)
    assert.ok(
      existsSync('src/routes/_workspace.tsx'),
      '缺少工作區 Layout src/routes/_workspace.tsx',
    )
  const preflight = new Map(changes)
  preflight.set('docs/features/' + operation + '.json', JSON.stringify(decision))
  for (const file of generated.keys()) {
    if (!preflight.has(file)) preflight.set(file, readFileSync(file, 'utf8'))
  }
  const components = plannedComponents(decision)
  for (const component of components) {
    if (component.reuse) preflight.set(component.path, readFileSync(component.path, 'utf8'))
  }
  for (const file of reused) {
    assert.equal(realpathSync(file), resolve(file), '共用模組必須是工作樹中的實際檔案 ' + file)
    preflight.set(file, readFileSync(file, 'utf8'))
  }
  verifyArchitecture(resolve('src/contexts'), preflight, removed)
  checkComponentTypes(
    preflight,
    components.filter((part) => part.portPath).map((part) => part.path),
    operation + ' 的 Adapter 必須實作已選輸出埠',
  )
  const pages = new Set(
    [decision.page, decision.api.includes('http') ? endpoint(decision) : undefined]
      .filter((route): route is string => Boolean(route))
      .map(routeShape),
  )
  if (existsSync('src/routes') && pages.size) {
    for (const entry of readdirSync('src/routes', { recursive: true, encoding: 'utf8' })) {
      const file = 'src/routes/' + entry
      if (!/\.tsx?$/.test(file) || changes.has(file) || removed.includes(file)) continue
      const source = readFileSync(file, 'utf8')
      const route = source.match(/\bcreateFileRoute\(\s*['"]([^'"]+)['"]/)
      assert.ok(
        !route || !pages.has(routeShape(route[1])),
        '路由衝突 ' + route?.[1] + ' → ' + file,
      )
    }
  }

  if (!reused.size) return
  for (const file of generated.keys()) {
    if (!/\.tsx?$/.test(file)) continue
    const { program } = parseSync(file, preflight.get(file)!)
    for (const node of program.body) {
      if (node.type !== 'ImportDeclaration' || !node.source.value.startsWith('.')) continue
      const target = relative('.', resolve(dirname(file), node.source.value))
      if (!reused.has(target)) continue
      const expected = node.specifiers.flatMap((item) =>
        item.type === 'ImportSpecifier'
          ? [item.imported.type === 'Identifier' ? item.imported.name : item.imported.value]
          : [],
      )
      if (!expected.length) continue
      const { module: metadata, errors } = parseSync(target, readFileSync(target, 'utf8'))
      assert.equal(errors.length, 0, '無法解析共用模組 ' + target)
      const exported = new Set(
        metadata.staticExports.flatMap((entry) =>
          entry.entries.flatMap((exported) => exported.exportName?.name ?? []),
        ),
      )
      for (const name of expected)
        assert.ok(exported.has(name), file + ' 需要 ' + target + ' 公開匯出 ' + name)
    }
  }
}
