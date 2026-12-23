import type { SnapshotChange } from './repository-version-control-commit.entity.ts'

export function lineChangeBudget() {
  return { remaining: 2_000_000 }
}

function splitDataLines(text: string) {
  return text ? text.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n') : []
}

/** Minimum insertions/deletions for stored Data text. Opaque references have no text.
 * Bound the LCS work across the entire query; a rejected comparison makes its week unknown.
 */
export function countLineChanges(
  changes: ReadonlyArray<SnapshotChange>,
  budget: { remaining: number },
) {
  let added = 0
  let removed = 0
  for (const change of changes) {
    const before = 'before' in change ? change.before : undefined
    const after = 'after' in change ? change.after : undefined
    if (before?.kind !== 'data' && after?.kind !== 'data') continue
    const a = splitDataLines(before?.kind === 'data' ? before.content : '')
    const b = splitDataLines(after?.kind === 'data' ? after.content : '')
    let start = 0
    while (start < a.length && a[start] === b[start]) start++
    while (a.length > start && b.length > start && a.at(-1) === b.at(-1)) {
      a.pop()
      b.pop()
    }
    const m = a.length - start
    const n = b.length - start
    if (m * n > budget.remaining) return null
    budget.remaining -= m * n
    let common = 0
    if (m && n) {
      const row = new Uint32Array(n + 1)
      for (let i = start; i < a.length; i++) {
        let diagonal = 0
        for (let j = 1; j <= n; j++) {
          const previous = row[j]
          row[j] = a[i] === b[start + j - 1] ? diagonal + 1 : Math.max(previous, row[j - 1])
          diagonal = previous
        }
      }
      common = row[n]
    }
    added += n - common
    removed += m - common
  }
  return { added, removed }
}
