import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

export function* literalQueryKeys(value: unknown): Generator<{ prefix: string; start: number }> {
  if (!value || typeof value !== 'object') return
  const node = value as {
    type?: string
    key?: { name?: string; value?: unknown }
    value?: { type?: string; elements?: ({ value?: unknown; start: number } | null)[] }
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
