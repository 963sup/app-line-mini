/*
# Gist publication and revision

## Purpose

Protect account library behavior through the ownership transfer.

```ts
visibleGists(rows, 'owner', reader) // → public entries in descending update order
changeGist(rows, staleRevisionCommand, newId, now) // → rejected without replacing the entry
```

## Scope

Public projection and the library decision at a fixed time.

## Laws

### GIST-01

A reader sees public entries in descending update order. Owners also see private entries. Only a current revision may replace or remove its entry. Creation consumes one of thirty slots. Valid requests return a decision without throwing.

## Authority

Published account.gist operations and the personal library charter.

## Invariants

Conflicts and missing targets produce no replacement. Successful edits preserve identity and increment revision once.

## State Transitions

Create, revise, remove and read without changing the original snapshot.

## Edge Cases

Empty library, full library, last slot, missing item, newer and older revisions.

## Counterexamples

A stale deletion succeeds. A public projection includes private content.

## Known Limitations

Authentication, transaction retries and account deletion are separate obligations.

## Unresolved Design Decisions

None for this transfer.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  changeGist,
  visibleGists,
} from '../../../src/contexts/collaboration/domain/gist-publication-gist.aggregate.ts'
import type { GistMutation } from '../../../src/contexts/collaboration/domain/gist-publication-gist.aggregate.ts'

const id = 'GIST-01'
const first = {
  title: 'A',
  filename: 'f',
  content: 'private',
  public: false,
  id: 'a',
  revision: 3,
  updatedAt: 4,
}
const second = { ...first, id: 'b', public: true, updatedAt: 1 }
const third = { ...second, id: 'c', updatedAt: 6 }
const items = [first, second, third]
const fields = { title: 'B', filename: 'g', content: 'new', public: true }
const edit = { ...fields, action: 'edit', id: 'b', revision: 3 } as const
const create = { ...fields, action: 'create' } as const
const remove = { action: 'delete', id: 'b', revision: 3 } as const
const created = { ...fields, id: 'z', revision: 1, updatedAt: 9 }
const stale = { status: 'conflict', message: 'Gist 已更新，請重新載入後再操作。' }
const full = Array.from({ length: 30 }, (_, i) => ({ ...first, id: String(i) }))
const histories: Array<{
  name: string
  expected: unknown
  command?: GistMutation
  rows?: typeof items
}> = [
  { name: 'reader', expected: [third, second] },
  { name: 'owner', expected: [third, first, second] },
  {
    name: 'edit',
    command: edit,
    expected: {
      status: 'ok',
      id: 'b',
      gists: [first, { ...fields, id: 'b', updatedAt: 9, revision: 4 }, third],
    },
  },
  { name: 'remove', command: remove, expected: { status: 'ok', id: 'b', gists: [first, third] } },
  { name: 'old', command: { ...remove, revision: 2 }, expected: stale },
  { name: 'future', command: { ...edit, revision: 4 }, expected: stale },
  { name: 'missing', command: { ...edit, id: 'd' }, expected: { status: 'not-found' } },
  {
    name: 'empty',
    command: create,
    rows: [],
    expected: { status: 'ok', id: 'z', gists: [created] },
  },
  {
    name: 'last',
    command: create,
    rows: full.slice(1),
    expected: { status: 'ok', id: 'z', gists: [...full.slice(1), created] },
  },
  {
    name: 'full',
    command: create,
    rows: full,
    expected: { status: 'conflict', message: '每個帳戶最多可保留 30 個 Gists。' },
  },
  {
    name: 'full delete',
    command: { ...remove, id: '0' },
    rows: full,
    expected: { status: 'ok', id: '0', gists: full.slice(1) },
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Respect visibility, capacity and current revision.',
    authority: 'Gist library',
    limits: 'Pure decisions.',
  },
  owns: [
    'src/contexts/collaboration/domain/gist-publication-gist.aggregate.ts#visibleGists',
    'src/contexts/collaboration/domain/gist-publication-gist.aggregate.ts#changeGist',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.rows ?? items],
  driver(h, observe) {
    const rows = structuredClone(h.rows ?? items)
    try {
      const result = h.command
        ? changeGist(
            rows,
            h.command,
            () => 'z',
            () => 9,
          )
        : visibleGists(rows, 'owner', h.name)
      observe('result', [result, rows])
    } catch {
      observe('result', 'unexpected exception')
    }
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'private leak',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: [[third, first, second], items] }],
    },
    {
      name: 'lost update',
      law: id,
      history: { enumerated: 4 },
      corrupt: () => [
        { checkpoint: 'result', value: [{ status: 'ok', id: 'b', gists: [first, third] }, items] },
      ],
    },
  ],
})
