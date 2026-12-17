import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export type Clause = { method: 'where' | 'orderBy'; field: string | null; mode: string | null }
type Index = {
  collectionGroup: string
  queryScope: string
  fields: Array<{ fieldPath: string; order?: string }>
}

/** Read the same collection indexes as the Firebase CLI for the default database. */
export function firestoreIndexes(root: string): Array<Index> {
  const config = JSON.parse(readFileSync(resolve(root, 'firebase.json'), 'utf8'))
  const { indexes } = JSON.parse(readFileSync(resolve(root, config.firestore.indexes), 'utf8'))
  assert.ok(Array.isArray(indexes), 'Firestore 索引設定缺少 indexes')
  return indexes
}

/** Check literal Admin SDK reads. Dynamic fields and cross-function builders need separate coverage. */
export function checkFirestoreIndex(
  indexes: Array<Index>,
  collection: string,
  clauses: Array<Clause>,
  location: string,
) {
  const equal = new Set<string>()
  const ranges = new Set<string>()
  const order = new Map<string, string>()
  for (const { method, field, mode } of clauses) {
    if (field === '__name__') continue
    if (!field || !mode) return
    if (method === 'orderBy') order.set(field, mode === 'desc' ? 'DESCENDING' : 'ASCENDING')
    else if (mode === '==' || mode === 'in') equal.add(field)
    else if (['<', '<=', '>', '>=', '!=', 'not-in'].includes(mode)) ranges.add(field)
    else return
  }
  // Implicit inequality ordering follows the last explicit direction, defaulting to ASC.
  const implicit = [...order.values()].at(-1) ?? 'ASCENDING'
  for (const field of [...ranges].sort()) if (!order.has(field)) order.set(field, implicit)
  if (!order.size || new Set([...equal, ...order.keys()]).size < 2) return
  for (const field of order.keys()) equal.delete(field)
  const sorted = [...order]
  const found = indexes.some(
    ({ collectionGroup, queryScope, fields }) =>
      collectionGroup === collection &&
      queryScope === 'COLLECTION' &&
      fields.length === equal.size + sorted.length &&
      [...equal].every((key) =>
        fields.slice(0, equal.size).some((f) => f.fieldPath === key && f.order),
      ) &&
      sorted.every(
        ([key, direction], i) =>
          fields[equal.size + i].fieldPath === key && fields[equal.size + i].order === direction,
      ),
  )
  const required = [...equal, ...sorted.map(([key, direction]) => key + ' ' + direction)]
  assert.ok(
    found,
    location +
      ' 缺少 Firestore COLLECTION 複合索引 ' +
      collection +
      ' (' +
      required.join(', ') +
      ')',
  )
}
