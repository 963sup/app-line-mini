/*
# Immutable file revision receipts

## Purpose

Prevent a reused request from publishing to a different file.

```ts
filePublication(row, command, version, true) // → rejects new revision when archived
filePublication(row, replayCommand, version, false) // → replay only for identical file, revision, bytes, name and creation title
```

## Scope

Normalized file writes, head comparison and immutable receipts within an authorized repository.

## Laws

### RES-REV-01

Only the same file, version, bytes, name and creation title may replay. New revisions require a matching head and an active repository.

## Authority

Resource Information file revisions, ADR-0011.

## Invariants

A receipt cannot fall through to a fresh write. Version one is reserved for creation.

## State Transitions

Normalize, derive the successor, distinguish publish from replay or conflict and select the title for a new head.

## Edge Cases

One byte, four MiB, empty and long titles, stale and exhausted versions, archived repository.

## Counterexamples

A receipt for a different file matches the same actor, request, name, bytes and version.

## Known Limitations

Storage identity, grant revocation and commit races need separate checks.

## Unresolved Design Decisions

No repair of inconsistent historical rows.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  filePublication,
  fileRevisionVersion,
  nextFileTitle,
  prepareFileWrite,
} from '../../../src/contexts/operations/domain/resource-information-file.aggregate.ts'
import type { FileWrite } from '../../../src/contexts/operations/domain/resource-information-file.aggregate.ts'

const id = 'RES-REV-01'
const file = { path: 'fresh', name: 'a.pdf', size: 1, sha256: 'digest' }
const create = { action: 'create', title: 'A', requestId: 'request', file } as const
const revise = {
  action: 'revise',
  fileId: 'a',
  expectedVersion: 1,
  requestId: 'request',
  file,
} as const
const original = { fileId: 'a', version: 2, title: 'A', file: { ...file, path: 'stored' } }
const head = { repositoryId: 'r', title: 'A', version: 1 }
type History = {
  name: string
  command: FileWrite
  receipt?: Partial<Omit<typeof original, 'file'>> & { file?: typeof file }
  archived?: boolean
  head?: typeof head
  expected: unknown
}
const conflicts = { action: 'conflict' }
const replay = { action: 'replay', path: 'stored' }
const publish = { action: 'publish' }
const histories: Array<History> = [
  {
    name: 'same key other file',
    command: revise,
    receipt: { fileId: 'b' },
    expected: [revise, 2, conflicts, null],
  },
  {
    name: 'confirmed replay',
    command: revise,
    receipt: {},
    archived: true,
    expected: [revise, 2, replay, null],
  },
  {
    name: 'creation replay',
    command: create,
    receipt: { version: 1 },
    expected: [create, 1, replay, 'A'],
  },
  {
    name: 'changed title',
    command: create,
    receipt: { version: 1, title: 'B' },
    expected: [create, 1, conflicts, 'A'],
  },
  {
    name: 'changed version',
    command: revise,
    receipt: { version: 3 },
    expected: [revise, 2, conflicts, null],
  },
  {
    name: 'changed digest',
    command: revise,
    receipt: { file: { ...file, sha256: 'other' } },
    expected: [revise, 2, conflicts, null],
  },
  {
    name: 'changed name',
    command: revise,
    receipt: { file: { ...file, name: 'b' } },
    expected: [revise, 2, conflicts, null],
  },
  {
    name: 'inline history',
    command: revise,
    receipt: { file: undefined },
    expected: [revise, 2, conflicts, null],
  },
  { name: 'archive', command: create, archived: true, expected: [create, 1, conflicts, 'A'] },
  { name: 'one byte', command: { ...create, title: ' A ' }, expected: [create, 1, publish, 'A'] },
  { name: 'existing head', command: create, head, expected: [create, 1, publish, null] },
  { name: 'same head', command: revise, head, expected: [revise, 2, publish, 'A'] },
  {
    name: 'another repo',
    command: revise,
    head: { ...head, repositoryId: 'x' },
    expected: [revise, 2, publish, null],
  },
  {
    name: 'stale head',
    command: revise,
    head: { ...head, version: 2 },
    expected: [revise, 2, publish, null],
  },
  {
    name: 'version zero',
    command: { ...revise, expectedVersion: 0 },
    expected: [{ ...revise, expectedVersion: 0 }, null, null, null],
  },
  {
    name: 'exhausted',
    command: { ...revise, expectedVersion: Number.MAX_SAFE_INTEGER },
    expected: [{ ...revise, expectedVersion: Number.MAX_SAFE_INTEGER }, null, null, null],
  },
  ...[' ', 'a'.repeat(513)].map((title) => ({
    name: 'invalid title ' + title.length,
    command: { ...create, title },
    expected: null,
  })),
  ...[{ size: 0 }, { size: 4194305 }, { name: '' }].map((change) => ({
    name: 'invalid file ' + JSON.stringify(change),
    command: { ...create, file: { ...file, ...change } },
    expected: null,
  })),
  {
    name: 'limits',
    command: { ...create, title: 'x'.repeat(512), file: { ...file, size: 4194304 } },
    expected: [
      { ...create, title: 'x'.repeat(512), file: { ...file, size: 4194304 } },
      1,
      publish,
      'x'.repeat(512),
    ],
  },
]
oracleProperty<History, unknown>({
  id,
  law: {
    statement:
      'Only the same file, version, bytes, name and creation title may replay. New revisions require a matching head and an active repository.',
    authority: 'Resource Information',
    limits: 'An authorized repository and immutable revision key.',
  },
  owns: [
    'src/contexts/operations/domain/resource-information-file.aggregate.ts#prepareFileWrite',
    'src/contexts/operations/domain/resource-information-file.aggregate.ts#fileRevisionVersion',
    'src/contexts/operations/domain/resource-information-file.aggregate.ts#replayedFilePath',
    'src/contexts/operations/domain/resource-information-file.aggregate.ts#nextFileTitle',
    'src/contexts/operations/domain/resource-information-file.aggregate.ts#filePublication',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => h.expected,
  driver(h, observe) {
    try {
      const c = prepareFileWrite(h.command)
      if (!c) {
        observe('receipt', null)
        return
      }
      const version = fileRevisionVersion(c)
      const row = h.receipt ? { ...original, ...h.receipt } : undefined
      observe('receipt', [
        c,
        version ?? null,
        version === undefined ? null : filePublication(row, c, version, h.archived ?? false),
        nextFileTitle(c, 'r', h.head) ?? null,
      ])
    } catch {
      observe('receipt', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('receipt', id, trace, [{ checkpoint: 'receipt', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'other file replays',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'receipt', value: [revise, 2, replay, null] }],
    },
  ],
})
