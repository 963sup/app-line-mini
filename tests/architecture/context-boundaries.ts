import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

export function* literalQueryKeys(value: unknown): Generator<{ prefix: string; start: number }> {
  if (!value || typeof value !== 'object') return
  const node = value as {
    type?: string
    key?: { name?: string; value?: unknown }
    value?: { type?: string; elements?: Array<{ value?: unknown; start: number } | null> }
  }
  if (
    node.type === 'Property' &&
    (node.key?.name === 'queryKey' || node.key?.value === 'queryKey') &&
    node.value?.type === 'ArrayExpression'
  ) {
    const first = node.value.elements?.[0]
    if (typeof first?.value === 'string') yield { prefix: first.value, start: first.start }
  }
  for (const child of Object.values(node)) yield* literalQueryKeys(child)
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
