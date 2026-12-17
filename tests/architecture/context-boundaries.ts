import type { parseSync } from 'vite'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

type KeyNode = {
  type?: string
  elements?: Array<{ value?: unknown; start: number } | null>
}

/** Inspect literal keys at Query options and at the app's named refresh entry points. */
export function literalQueryKeys(program: ReturnType<typeof parseSync>['program']) {
  const refresh = new Set<string>()
  for (const stmt of program.body) {
    if (stmt.type !== 'ImportDeclaration' || !/\/query\/refresh(?:\.ts)?$/.test(stmt.source.value))
      continue
    for (const spec of stmt.specifiers) {
      if (
        spec.type === 'ImportSpecifier' &&
        spec.imported.type === 'Identifier' &&
        ['refreshFamilies', 'refreshSources'].includes(spec.imported.name)
      )
        refresh.add(spec.local.name)
    }
  }
  return scan(program)

  function* key(array?: KeyNode | null) {
    const first = array?.type === 'ArrayExpression' ? array.elements?.[0] : undefined
    if (typeof first?.value === 'string') yield { prefix: first.value, start: first.start }
  }

  function* scan(value: unknown): Generator<{ prefix: string; start: number }> {
    if (!value || typeof value !== 'object') return
    const node = value as {
      type?: string
      key?: { name?: string; value?: unknown }
      value?: KeyNode
      callee?: { name?: string }
      arguments?: Array<{ type?: string; elements?: Array<KeyNode | null> }>
    }
    if (
      node.type === 'Property' &&
      (node.key?.name === 'queryKey' || node.key?.value === 'queryKey')
    )
      yield* key(node.value)
    if (node.type === 'CallExpression' && node.callee?.name && refresh.has(node.callee.name)) {
      const keys = node.arguments?.[1]
      if (keys?.type === 'ArrayExpression') for (const item of keys.elements ?? []) yield* key(item)
    }
    for (const child of Object.values(node)) yield* scan(child)
  }
}

export function collectionOwners(
  root: string,
  contexts: Iterable<string>,
  read: (path: string) => string,
  exists: (path: string) => boolean = existsSync,
) {
  const owners = new Map<string, string>()
  for (const context of contexts) {
    const path = resolve(root, context, 'firestore-collections.json')
    if (!exists(path)) continue
    const names: unknown = JSON.parse(read(path))
    assert.ok(Array.isArray(names), 'Firestore 集合宣告須為陣列：' + path)
    for (const name of names) {
      assert.ok(
        typeof name === 'string' && name.trim() === name && name && !name.includes('/'),
        'Firestore 宣告須使用頂層集合名稱：' + path,
      )
      const owner = owners.get(name)
      assert.ok(!owner, `Firestore 集合 ${name} 重複宣告：${owner}、${context}`)
      owners.set(name, context)
    }
  }
  return owners
}

/** 各來源用來定義語言、模型與契約的文件。 */
export const sourceDocuments = ['CONTEXT.md', 'language.md', 'model.md', 'ports.md'] as const

/** 比對來源索引與實際目錄。只驗證可導覽的所有權，不從目錄推導聚合或交易。 */
export function checkContextMaps(root: string, contexts: Array<string>) {
  const index = readFileSync(resolve(root, 'README.md'), 'utf8')
  const map = readFileSync(resolve(root, 'domain-map.md'), 'utf8')
  const rows = (document: string, heading: string) => {
    const lines = document.split(/\r?\n/)
    const start = lines.indexOf(heading)
    assert.notEqual(start, -1, '缺少 ' + heading)
    const owners = new Map<string, Array<string>>()
    for (const line of lines.slice(start + 1)) {
      if (line.startsWith('#')) break
      if (!line.startsWith('|')) continue
      const links = Array.from(line.matchAll(/\[([^\]]+)\]\(([^\s)]+)\)/g))
      if (!links.length) continue
      // 以讀者看見的 Context 名稱核對路徑，避免整列連結對調仍然通過。
      const label = line.split('|')[1].trim().split('／')[0]
      const owner = (label.startsWith('[') ? links[0][1] : label).toLowerCase()
      assert.ok(!owners.has(owner), heading + ' 重複登記 ' + owner)
      for (const [, title, path] of links) {
        if (path.includes('/domain/'))
          assert.equal(
            path,
            owner + '/domain/' + title + '/',
            heading + ' 模組名稱與路徑不符 ' + path,
          )
      }
      owners.set(
        owner,
        links.map((match) => match[2]),
      )
    }
    assert.deepEqual(new Set(owners.keys()), new Set(contexts), heading + ' 與 Context 目錄不符')
    return owners
  }
  const sources = rows(index, '## 領域文件閱讀索引')
  const boundaries = rows(map, '## Bounded Contexts（界限上下文）')
  const modules = rows(map, '#### Domain Module Map')
  for (const name of contexts) {
    const docs = [...sourceDocuments, 'firestore-collections.json'].map((file) => name + '/' + file)
    const source = sources.get(name)
    for (const path of docs) {
      assert.ok(source?.includes(path), '領域文件閱讀索引缺少 ' + path)
      assert.ok(
        statSync(resolve(root, path), { throwIfNoEntry: false })?.isFile(),
        '缺少來源檔案 ' + path,
      )
    }
    for (const file of ['CONTEXT.md', 'language.md']) {
      const path = name + '/' + file
      assert.ok(boundaries.get(name)?.includes(path), 'Bounded Contexts 缺少 ' + path)
    }
    const model = name + '/model.md'
    const row = modules.get(name) ?? []
    assert.ok(row.includes(model), 'Domain Module Map 缺少 ' + model)
    const domain = resolve(root, name, 'domain')
    const expected = existsSync(domain)
      ? readdirSync(domain, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => name + '/domain/' + entry.name + '/')
      : []
    const linked = row.filter((path) => path.includes('/domain/'))
    assert.deepEqual(linked.sort(), expected.sort(), name + ' 的 Domain Module Map 與來源目錄不符')
  }
}

/** The static diagrams use a deliberately small Mermaid subset, one import per line. */
function importDiagram(document: string, heading: string, label: string) {
  const section = document.split(/^#{3,4} /m).find((part) => part.startsWith(heading + '\n'))
  const blocks = [...(section ?? '').matchAll(/```mermaid\n([\s\S]*?)```/g)]
  assert.ok(blocks.length, '找不到' + label)
  const diagram = new Map<string, Set<string>>()
  const labels = new Map<string, string>()
  function checkLabel(id: string, title: string | undefined) {
    if (!title) return
    const previous = labels.get(id)
    assert.ok(!previous || previous === title, label + '節點名稱不一致 ' + id)
    labels.set(id, title)
  }
  for (const [, block] of blocks) {
    const [header, ...rows] = block.trim().split('\n')
    assert.ok(header === 'flowchart TD' && rows.length, label + '需要非空的 flowchart TD')
    for (const line of rows) {
      const match =
        /^(\w+)(?:\["([^"]+)"\])?(?:\s+-->(?:\|[^|]+\|)?\s+(\w+)(?:\["([^"]+)"\])?)?$/.exec(
          line.trim(),
        )
      assert.ok(match, label + '每行只列一個節點或一條匯入邊 ' + line)
      const [, source, sourceLabel, target, targetLabel] = match
      checkLabel(source, sourceLabel)
      if (target) checkLabel(target, targetLabel)
      const targets = diagram.get(source) ?? new Set<string>()
      diagram.set(source, targets)
      if (!target) continue
      if (!diagram.has(target)) diagram.set(target, new Set())
      assert.ok(!targets.has(target), label + '重複匯入邊 ' + line)
      targets.add(target)
    }
  }
  return diagram
}

/** Include isolated Contexts when comparing actual cross-context imports. */
export function checkContextDiagram(
  document: string,
  imports: ReadonlyMap<string, ReadonlySet<string>>,
) {
  const diagram = importDiagram(
    document.replaceAll('\r\n', '\n'),
    'Context 內部構件與跨域協作',
    '跨域圖',
  )
  const normalized = new Map<string, Set<string>>()
  for (const [source, targets] of diagram) {
    assert.ok(!normalized.has(source.toLowerCase()), '跨域圖重複節點 ' + source)
    normalized.set(source.toLowerCase(), new Set([...targets].map((name) => name.toLowerCase())))
  }
  assert.deepEqual(normalized, imports, '跨域圖與實際 Context 匯入不符')
}

// Labels describe the illustrated modules. Authorization to import them stays in dependency-cruiser.
const overview: Record<string, RegExp> = {
  Entry: /^(?:start|server)\.ts$/,
  Router: /^router\.tsx$/,
  Tree: /^routeTree\.gen\.ts$/,
  Root: /^routes\/__root\.tsx$/,
  HTTP: /^routes\/api\//,
  RPC: /^routes\/functions\//,
  App: /^app\/(?:pages|layouts)\//,
  Widget: /^app\/widgets\//,
  Query: /^app\/query\//,
  Flow: /^app\/workflows\//,
  Presentation: /^app\/(?:i18n|feedback)\//,
  Feature: /^app\/features\//,
  UI: /^shadcn\//,
  Inbound: /^adapters\/in\//,
  Outbound: /^adapters\/out\//,
  Boot: /^bootstrap\//,
  Platform: /^infrastructure\/integrations\/(?!.*\.(?:browser|server)\.ts$)/,
  Browser: /^infrastructure\/.+\.browser\.ts$/,
  Server: /^infrastructure\/(?!http\/).+\.server\.ts$/,
  Transport: /^infrastructure\/http\//,
  Env: /^environments\//,
  Core: /^core\//,
  CT: /^contexts\/[^/]+\/contracts\/(?!application\.ts$)/,
  Use: /^contexts\/[^/]+\/contracts\/application\.ts$/,
  Cases: /^contexts\/[^/]+\/application\/(?!ports\/)/,
  Ports: /^contexts\/[^/]+\/application\/ports\//,
  Domain: /^contexts\/[^/]+\/domain\//,
}

/** Never hide a new production module behind an incomplete or ambiguous group. */
export function overviewNode(file: string): string {
  const groups = Object.keys(overview).filter((name) => overview[name].test(file))
  assert.equal(groups.length, 1, '整體依賴圖須唯一歸類 ' + file)
  return groups[0]
}

const conversion = new Map(
  Object.entries({
    Op: 'bootstrap/operations/project/project-item/convert-draft-issue.server.ts',
    Use: 'contexts/project/contracts/application.ts',
    App: 'contexts/project/application/commands/project-item/convert-draft-issue.ts',
    Port: 'contexts/project/application/ports/out/project-item/convert-draft-issue.ts',
    Bind: 'bootstrap/dependencies/project/firestore/project.server.ts',
    Store: 'infrastructure/persistence/project/firestore/project.server.ts',
    Data: 'contexts/project/contracts/persistence.ts',
    Repo: 'bootstrap/operations/repository/collaboration.server.ts',
    Access: 'bootstrap/operations/repository/access.server.ts',
  }).map(([node, path]) => [path, node]),
)

/** Verify the union of the views in each section against all direct imports among its modules. */
export function checkImportDiagrams(
  document: string,
  edges: ReadonlyMap<string, ReadonlySet<string>>,
  localName: (file: string) => string,
) {
  const text = document.replaceAll('\r\n', '\n')
  function verify(heading: string, identify: (file: string) => string | undefined) {
    const diagram = importDiagram(text, heading, heading)
    const nodes = new Map([...edges.keys()].map((file) => [file, identify(localName(file))]))
    const actual = new Map<string, Set<string>>()
    for (const [file, imports] of edges) {
      const source = nodes.get(file)
      if (!source) continue
      const targets = actual.get(source) ?? new Set<string>()
      actual.set(source, targets)
      for (const dependency of imports) {
        const target = nodes.get(dependency)
        if (target && source !== target) targets.add(target)
      }
    }
    for (const [source, targets] of diagram) {
      assert.ok(actual.has(source), heading + '缺少來源模組 ' + source)
      for (const target of targets)
        assert.ok(
          actual.get(source)?.has(target),
          heading + '缺少直接匯入 ' + source + ' → ' + target,
        )
    }
    for (const node of actual.keys()) assert.ok(diagram.has(node), heading + '缺少節點 ' + node)
    for (const [source, targets] of actual)
      for (const target of targets)
        assert.ok(
          diagram.get(source)?.has(target),
          heading + '漏列直接匯入 ' + source + ' → ' + target,
        )
    return { actual, diagram }
  }
  const { actual, diagram } = verify('整體依賴圖', overviewNode)
  verify('Context 內部依賴', (file) => conversion.get(file))
  return [...actual.keys()].sort().flatMap((source) =>
    [...actual.get(source)!].sort().map((target) => ({
      source,
      target,
      illustrated: diagram.get(source)!.has(target),
    })),
  )
}
