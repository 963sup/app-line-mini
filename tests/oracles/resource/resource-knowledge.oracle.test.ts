/*
# Knowledge publication and fixed evidence

## Purpose

Check the reply, evidence lookup and staged write of operateKnowledgeEntry.

```ts
operateKnowledgeEntry('actor', command, ports) // → no transition when manager authority is revoked
operateKnowledgeEntry('actor', sameDraft, ports) // → no write for exact replay
```

## Scope

One source-authorized transaction attempt, including draft replay and withdrawal after evidence loss.

## Laws

### RES-KNOW-01

Only the current manager can advance an unarchived entry one step at its expected version. An exact draft replay writes nothing. Every disclosed entry requires the original evidence and current read rights, with unpublished entries restricted to managers and withdrawn entries hidden.

## Authority

docs/domain/resource.model.md, Knowledge entries and 知識條目與證據.

## Invariants

The entry retains both the claim and the fixed file revision. Withdrawal must remain possible without that evidence.

## State Transitions

Draft, verification, publication and withdrawal preserve prior attribution. Only publication admits ordinary readers.

## Edge Cases

Ownership generation mismatch, lost read access, archive, stale version, exhausted version and changed replay intent.

## Counterexamples

A reader after withdrawal cannot see the claim even if its file is still readable. The original manager cannot publish after losing management rights.

## Known Limitations

The repository and generation facts are supplied by ports. Storage, Firestore conflict retries and HTTP projection require separate integration checks.

## Unresolved Design Decisions

No expiry schedule or alternative evidence sources are assumed.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { transactionScopeBrand } from '../../../src/core/transaction/transaction-scope.core.ts'
import { operateKnowledgeEntry } from '../../../src/contexts/operations/application/resource-manage-knowledge-entry.command.ts'
import type {
  KnowledgeEntry,
  KnowledgeEntryCommand,
} from '../../../src/contexts/operations/domain/resource-information-knowledge-entry.aggregate.ts'

const id = 'RES-KNOW-01'
const target = { ownerId: 'owner', repositoryId: 'repo', id: 'entry' }
const evidence = { fileId: 'file', revisionId: 'rev1' }
const content = { title: 'Title', claim: 'Claim', evidence }
const draft = { id: 'entry', ...content, state: 'draft', version: 1 } as const
const verified = { ...draft, state: 'verified', version: 2, verifiedBy: 'verifier' } as const
const published = { ...verified, state: 'published', version: 3, publishedBy: 'publisher' } as const
const withdrawn = { ...published, state: 'withdrawn', version: 4 } as const
const create = { ...target, action: 'draft', ...content } as const
const verify = { ...target, action: 'verify', version: 1 } as const
const publish = { ...target, action: 'publish', version: 2 } as const
const withdraw = { ...target, action: 'withdraw', version: 3 } as const
const read = { ...target, action: 'read' } as const

type History = {
  name: string
  command: KnowledgeEntryCommand
  current?: KnowledgeEntry | null
  actor?: string
  access?: 'reader' | 'revoked' | 'transferred' | 'archived' | 'outside'
  lost?: boolean
  status: 'ok' | 'not-found' | 'forbidden' | 'conflict' | 'invalid'
  checked?: boolean
  disclosed?: KnowledgeEntry
  write?: KnowledgeEntry
}

// Each transition names its own before and after states. Replay discloses the unchanged draft.
const histories: Array<History> = [
  {
    name: 'invalid evidence at publication',
    command: publish,
    current: verified,
    lost: true,
    status: 'invalid',
    checked: true,
  },
  { name: 'new', command: create, status: 'ok', checked: true, disclosed: draft, write: draft },
  {
    name: 'replay',
    command: create,
    current: draft,
    status: 'ok',
    checked: true,
    disclosed: draft,
  },
  {
    name: 'expired replay',
    command: create,
    current: draft,
    lost: true,
    status: 'invalid',
    checked: true,
  },
  { name: 'late replay', command: create, current: verified, status: 'conflict' },
  { name: 'new title', command: { ...create, title: 'Other' }, current: draft, status: 'conflict' },
  { name: 'new claim', command: { ...create, claim: 'Other' }, current: draft, status: 'conflict' },
  {
    name: 'new file',
    command: { ...create, evidence: { ...evidence, fileId: 'other' } },
    current: draft,
    status: 'conflict',
  },
  {
    name: 'new revision',
    command: { ...create, evidence: { ...evidence, revisionId: 'rev2' } },
    current: draft,
    status: 'conflict',
  },
  {
    name: 'verify',
    command: verify,
    actor: 'verifier',
    current: draft,
    status: 'ok',
    checked: true,
    disclosed: verified,
    write: verified,
  },
  {
    name: 'publish',
    command: publish,
    actor: 'publisher',
    current: verified,
    status: 'ok',
    checked: true,
    disclosed: published,
    write: published,
  },
  {
    name: 'withdraw after loss',
    command: withdraw,
    current: published,
    lost: true,
    status: 'ok',
    write: withdrawn,
  },
  {
    name: 'withdraw again',
    command: { ...withdraw, version: 4 },
    current: withdrawn,
    status: 'conflict',
  },
  { name: 'missing', command: verify, status: 'conflict' },
  { name: 'no entry', command: read, status: 'not-found' },
  {
    name: 'skip verification',
    command: { ...publish, version: 1 },
    current: draft,
    status: 'conflict',
  },
  {
    name: 'skip publication',
    command: { ...withdraw, version: 2 },
    current: verified,
    status: 'conflict',
  },
  {
    name: 'stale publication',
    command: { ...publish, version: 1 },
    current: verified,
    status: 'conflict',
  },
  {
    name: 'future version',
    command: { ...publish, version: 3 },
    current: verified,
    status: 'conflict',
  },
  {
    name: 'exhausted',
    command: { ...publish, version: Number.MAX_SAFE_INTEGER },
    current: { ...verified, version: Number.MAX_SAFE_INTEGER },
    status: 'conflict',
  },
  {
    name: 'other entry write',
    command: verify,
    current: { ...draft, id: 'other' },
    status: 'conflict',
  },
  {
    name: 'other entry read',
    command: read,
    current: { ...published, id: 'other' },
    status: 'not-found',
  },
  { name: 'old generation', command: create, current: null, status: 'not-found' },
  {
    name: 'transferred',
    command: read,
    current: published,
    access: 'transferred',
    status: 'not-found',
  },
  {
    name: 'read revoked',
    command: read,
    current: published,
    access: 'revoked',
    status: 'not-found',
  },
  {
    name: 'management revoked',
    command: publish,
    current: verified,
    access: 'reader',
    status: 'forbidden',
  },
  {
    name: 'outside reader',
    command: verify,
    current: draft,
    access: 'outside',
    status: 'forbidden',
  },
  {
    name: 'archived',
    command: withdraw,
    current: published,
    access: 'archived',
    status: 'forbidden',
  },
  {
    name: 'archived read',
    command: read,
    current: published,
    access: 'archived',
    status: 'ok',
    checked: true,
    disclosed: published,
  },
]
// The visibility table defines who reaches evidence resolution before disclosure.
for (const [current, audiences] of [
  [draft, ['manager']],
  [verified, ['manager']],
  [published, ['manager', 'reader']],
  [withdrawn, []],
] as Array<[KnowledgeEntry, Array<string>]>) {
  for (const audience of ['manager', 'reader']) {
    for (const lost of [true, false]) {
      const checked = audiences.includes(audience)
      const allowed = checked && !lost
      histories.push({
        name: [current.state, audience, lost ? 'expired' : 'live'].join(' '),
        current,
        command: read,
        access: audience === 'reader' ? 'reader' : undefined,
        lost,
        checked,
        status: allowed ? 'ok' : 'not-found',
        disclosed: allowed ? current : undefined,
      })
    }
  }
}

oracleProperty<History, unknown>({
  id,
  law: {
    statement:
      'Only the current manager can advance an unarchived entry one step at its expected version. An exact draft replay writes nothing. Every disclosed entry requires the original evidence and current read rights, with unpublished entries restricted to managers and withdrawn entries hidden.',
    authority: 'docs/domain/resource.model.md, Knowledge entries',
    limits: 'One attempt with supplied current access, generation and fixed evidence facts.',
  },
  owns: [
    'src/contexts/operations/application/resource-manage-knowledge-entry.command.ts#operateKnowledgeEntry',
    'src/contexts/operations/domain/resource-information-knowledge-entry.aggregate.ts#changeKnowledgeEntry',
    'src/contexts/operations/domain/resource-information-knowledge-entry.aggregate.ts#canDiscloseKnowledge',
    'src/contexts/operations/domain/resource-information-knowledge-entry.aggregate.ts#decideKnowledge',
  ],
  histories,
  label: (h) => h.name,
  // Denials cannot write. Only eligible candidates need a source lookup.
  model: (h) => [
    h.disclosed ? { status: h.status, record: h.disclosed } : { status: h.status },
    h.checked ? [['repo', evidence]] : [],
    h.write ? [h.write] : [],
  ],
  async driver(h, observe) {
    const reads: Array<unknown> = []
    const writes: Array<KnowledgeEntry> = []
    try {
      const result = await operateKnowledgeEntry(h.actor ?? 'actor', h.command, {
        unitOfWork: { run: (work) => work({ [transactionScopeBrand]: true }) },
        repository: () =>
          Promise.resolve(
            h.access === 'revoked'
              ? undefined
              : {
                  ownerId: h.access === 'transferred' ? 'other' : 'owner',
                  ownerGeneration: 4,
                  archived: h.access === 'archived',
                  ownerAccess:
                    h.access === 'outside' ? undefined : { canManage: h.access !== 'reader' },
                },
          ),
        store: () => ({
          read: () => Promise.resolve(h.current),
          save: (record) => {
            writes.push(record)
          },
        }),
        evidenceExists: (_, repositoryId, ref) => {
          reads.push([repositoryId, ref])
          return Promise.resolve(!h.lost)
        },
      })
      observe('attempt', [result, reads, writes])
    } catch {
      observe('attempt', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('attempt', id, trace, [{ checkpoint: 'attempt', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'published without evidence',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [
        {
          checkpoint: 'attempt',
          value: [{ status: 'ok', record: published }, [['repo', evidence]], [published]],
        },
      ],
    },
  ],
})
