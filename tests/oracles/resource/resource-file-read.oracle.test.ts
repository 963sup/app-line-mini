/*
# Authorized file queries

## Purpose

Keep hidden assets and storage paths out of file summaries and download replies.

```ts
readFiles(undefined, unauthorizedPorts) // → no records
downloadRevision(resolveAuthorizedRevision, readBody) // → only name and body of the exact authorized revision
```

## Scope

List, history, digest validation and download orchestration on scoped read ports.

## Laws

### RES-READ-01

An inaccessible source returns no records. A download can use only an authorized exact revision and exposes only its name and body.

## Authority

Resource Information file queries and download contract.

## Invariants

No storage lookup for invalid or invisible revisions. No latest-version substitution. Distinguish empty inventory from inaccessible inventory.

## State Transitions

Query a scope, resolve the caller's revision and observe storage access.

## Edge Cases

Tied titles, empty history, invalid digest, missing object and provider failure.

## Counterexamples

A denied lookup reads a previously cached object.

## Known Limitations

Transaction isolation and actual actor access require Emulator checks.

## Unresolved Design Decisions

No recovery of missing bytes.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  downloadRevision,
  readFiles,
  resolveFileRevision,
} from '../../../src/contexts/operations/application/resource-read-files.query.ts'

const id = 'RES-READ-01'
const first = { id: 'one', fileId: 'b', title: 'A', version: 1 }
const second = { id: 'two', fileId: 'c', title: 'A', version: 2 }
const third = { id: 'three', fileId: 'a', title: 'B', version: 3 }
const file = { path: 'original', name: 'name', size: 3, sha256: 'abc' }
const notFound = { status: 'not-found' }
const download = { name: 'name', body: 'abc' }
const list = { status: 'ok', files: [first, second, third] }
const read = ['list', 'resolve', 'original']
type History = { name: string; revision?: string; history?: boolean; expected: unknown }
const histories: Array<History> = [
  { name: 'not authorized', expected: [['list', 'resolve'], notFound, null] },
  { name: 'list', expected: [read, list, download] },
  { name: 'empty', expected: [read, { status: 'ok', files: [] }, download] },
  {
    name: 'history',
    history: true,
    expected: [
      ['b', 'resolve', 'original'],
      { status: 'ok', revisions: [{ ...first, content: 'legacy' }] },
      download,
    ],
  },
  {
    name: 'empty history',
    history: true,
    expected: [['b', 'resolve', 'original'], notFound, download],
  },
  { name: 'object missing', expected: [read, list, null] },
  { name: 'provider failure', expected: [read, list, 'provider'] },
  ...['a'.repeat(63), 'a'.repeat(65), 'G'.repeat(64), '', 'a'.repeat(64) + '/other'].map(
    (revision, i) => ({ name: 'invalid ' + i, revision, expected: [['list'], list, null] }),
  ),
]
oracleProperty<History, unknown>({
  id,
  law: {
    statement:
      'An inaccessible source returns no records. A download can use only an authorized exact revision and exposes only its name and body.',
    authority: 'Resource Information',
    limits: 'Scoped data and object readers.',
  },
  owns: [
    'src/contexts/operations/application/resource-read-files.query.ts#readFiles',
    'src/contexts/operations/application/resource-read-files.query.ts#resolveFileRevision',
    'src/contexts/operations/application/resource-read-files.query.ts#downloadRevision',
    'src/contexts/operations/application/resource-read-files.query.ts#listInformation',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => h.expected,
  async driver(h, observe) {
    const calls: Array<string> = []
    let result
    try {
      result = await readFiles(h.history ? 'b' : undefined, {
        list: () => {
          calls.push('list')
          return Promise.resolve(
            h.name === 'not authorized'
              ? undefined
              : h.name === 'empty'
                ? []
                : [third, second, { ...first, file }],
          )
        },
        history: (key) => {
          calls.push(key)
          return Promise.resolve(h.name === 'history' ? [{ ...first, content: 'legacy' }] : [])
        },
      })
      const output = await downloadRevision(
        () =>
          resolveFileRevision(h.revision ?? 'a0'.repeat(32), () => {
            calls.push('resolve')
            return Promise.resolve(h.name === 'not authorized' ? undefined : file)
          }),
        (path) => {
          calls.push(path)
          if (h.name === 'provider failure') return Promise.reject(new Error('provider'))
          return Promise.resolve(h.name === 'object missing' ? undefined : { body: 'abc', path })
        },
      )
      observe('read', [calls, result, output ?? null])
    } catch (e) {
      observe('read', [calls, result, e instanceof Error ? e.message : 'unknown'])
    }
  },
  check: (_, trace, want) =>
    differs('read', id, trace, [{ checkpoint: 'read', value: want }]) ?? pass,
  calibrations: [
    {
      name: 'reused cached path',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'read', value: [read, notFound, download] }],
    },
  ],
})
