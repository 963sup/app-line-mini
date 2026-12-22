/*
# Fixed source extraction

## Purpose

Prevent partial or stale preview after evidence or permission loss.

```ts
hasValidExtractionSources([]) // → false
extractWorkItems(selection, ports) // → no result when writer authority is revoked before release
```

## Scope

Source selection, document preflight and writer generation at provider boundaries.

## Laws

### RES-EXT-01

Preflight one to three distinct pinned revisions before recognition. Require the same active writer scope before each provider call and before releasing any result.

## Authority

Resource Information extraction contract and file rules.

## Invariants

No partial release. No model call when the batch is invalid.

## State Transitions

Authorize, read all versions, recheck before each call and verify the final response.

## Edge Cases

Repeated file across versions, transfer and return, oversized bytes, missing object, provider rejection.

## Counterexamples

An earlier document was valid but the last document was missing. No recognition may start.

## Known Limitations

The byte provider verifies the stored digest. No external model is invoked here.

## Unresolved Design Decisions

No reimbursement or recovery policy for an already issued external call.
*/
import { hasValidExtractionSources } from '../../../src/contexts/operations/domain/resource-information-extraction-sources.service.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  extractWorkItems,
  extractionWriter,
} from '../../../src/contexts/operations/application/resource-extract-work-items.query.ts'

const id = 'RES-EXT-01'
const a = { fileId: 'f', revisionId: 'a' },
  b = { fileId: 'f', revisionId: 'b' },
  c = { fileId: 'g', revisionId: 'a' }
const group = (source: typeof a) => ({
  source,
  items: [{ name: source.fileId + source.revisionId, unit: 'ea', quantity: '1' }],
})
const invalid = { status: 'invalid' },
  denied = { status: 'forbidden' }
const pre = ['auth', 'fa', 'fb']
const done = [...pre, 'auth', 'model:fa', 'auth', 'model:fb', 'auth']
type History = { name: string; sources?: Array<typeof a>; calls: Array<string>; expected: unknown }
const histories: Array<History> = [
  { name: 'missing', calls: pre, expected: { status: 'not-found', sourceIndex: 1 } },
  { name: 'short header', calls: pre, expected: { ...invalid, sourceIndex: 1 } },
  { name: 'oversize', calls: pre, expected: { ...invalid, sourceIndex: 1 } },
  { name: 'empty', sources: [], calls: [], expected: invalid },
  {
    name: 'over limit',
    sources: [a, b, c, { fileId: 'g', revisionId: 'b' }],
    calls: [],
    expected: invalid,
  },
  { name: 'duplicate', sources: [a, { ...a }], calls: [], expected: invalid },
  { name: 'absent', calls: ['auth'], expected: denied },
  { name: 'archive', calls: ['auth'], expected: denied },
  { name: 'wrong owner', calls: ['auth'], expected: denied },
  { name: 'revoked', calls: [...pre, 'auth'], expected: denied },
  { name: 'transfer', calls: done.slice(0, 6), expected: denied },
  { name: 'final revocation', calls: done, expected: denied },
  { name: 'unmapped', calls: done.slice(0, 7), expected: 'offline' },
  { name: 'mapped', calls: [...done.slice(0, 7), 'offline'], expected: { status: 'unavailable' } },
  { name: 'four MiB', calls: done, expected: { status: 'ok', groups: [group(a), group(b)] } },
  {
    name: 'three',
    sources: [a, b, c],
    calls: [...pre, 'ga', 'auth', 'model:fa', 'auth', 'model:fb', 'auth', 'model:ga', 'auth'],
    expected: { status: 'ok', groups: [group(a), group(b), group(c)] },
  },
]
oracleProperty<History, unknown>({
  id,
  law: {
    statement:
      'Preflight one to three distinct pinned revisions before recognition. Require the same active writer scope before each provider call and before releasing any result.',
    authority: 'Resource Information',
    limits: 'Authorized inputs and bounded bytes.',
  },
  owns: [
    'src/contexts/operations/application/resource-extract-work-items.query.ts#extractWorkItems',
    'src/contexts/operations/application/resource-extract-work-items.query.ts#extractionWriter',
    'src/contexts/operations/domain/resource-information-extraction-sources.service.ts#hasValidExtractionSources',
    'src/contexts/operations/domain/resource-information-asset.vo.ts#fixedFileReferenceKey',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.calls, h.expected],
  async driver({ name, sources }, observe) {
    const calls: Array<string> = []
    let round = 0
    const canWrite = extractionWriter('owner', () => {
      round++
      calls.push('auth')
      return Promise.resolve(
        name === 'absent'
          ? undefined
          : {
              ownerId: name === 'wrong owner' ? 'other' : 'owner',
              canWrite: !(
                (name === 'revoked' && round === 2) ||
                (name === 'final revocation' && round === 4)
              ),
              archived: name === 'archive',
              ownerGeneration: name === 'transfer' && round === 3 ? 2 : 1,
            },
      )
    })
    try {
      const selection = sources ?? [a, b]
      if (typeof hasValidExtractionSources(selection) !== 'boolean')
        calls.push('invalid selection verdict')
      const result = await extractWorkItems(selection, {
        canWrite: async () => {
          const allowed = await canWrite()
          if (typeof allowed !== 'boolean') calls.push('invalid access verdict')
          return allowed
        },
        read: ({ fileId, revisionId }) => {
          calls.push(fileId + revisionId)
          if (revisionId === 'b' && name === 'missing') return Promise.resolve(undefined)
          const size =
            revisionId === 'b' && name === 'oversize' ? 4194305 : name === 'four MiB' ? 4194304 : 6
          const bytes = new Uint8Array(size)
          bytes.set(
            new TextEncoder().encode(
              revisionId === 'b' && name === 'short header' ? '%PDF' : '%PDF-',
            ),
          )
          bytes[5] = revisionId.charCodeAt(0)
          return Promise.resolve(bytes)
        },
        recognize: (bytes, source) => {
          calls.push('model:' + source.fileId + String.fromCharCode(bytes[5]))
          if (source.revisionId === 'b' && (name === 'unmapped' || name === 'mapped'))
            return Promise.reject(new Error('offline'))
          return Promise.resolve({
            items: [{ name: source.fileId + source.revisionId, unit: 'ea', quantity: '1' }],
          })
        },
        failure:
          name === 'mapped'
            ? (e) => {
                calls.push(e instanceof Error ? e.message : 'unknown')
                return { status: 'unavailable' }
              }
            : undefined,
      })
      observe('batch', [calls, result])
    } catch (e) {
      observe('batch', [calls, e instanceof Error ? e.message : 'unknown'])
    }
  },
  check: (_, trace, want) =>
    differs('batch', id, trace, [{ checkpoint: 'batch', value: want }]) ?? pass,
  calibrations: [
    {
      name: 'partial release',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'batch', value: [pre, { status: 'ok', groups: [group(a)] }] }],
    },
  ],
})
