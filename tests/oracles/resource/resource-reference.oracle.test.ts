/*
# Pinned work evidence

## Purpose

An Issue reference cannot authorize a file, and a later head cannot replace the recorded edition.

```ts
matchesFileRevision(repositoryId, revisionId, row, { fileId }) // → false when evidence belongs to another file
pinnedRevision(attempt, repositoryId, fileId, revisionId) // → no identity when the exact revision is absent
```

## Scope

Read the exact Resource.Information revision in the authorized Repository attempt. The Issue writer owns the relationship and returns only success or rejection.

## Laws

### RES-REF-01

A reference needs live authority and the exact source, scope, asset and revision. Return identity only. Missing or different evidence cannot validate the work.

## Authority

Resource Information fixed references and Repository issue evidence (resource.model.md, File domain contract).

## Invariants

The Repository operation supplies the work and purpose. The source lookup uses the caller's attempt and the exact immutable key, even if a newer head exists.

## State Transitions

Look up the request key, check a fixed edition, and attempt to link that evidence to currently authorized work.

## Edge Cases

Revoked or archived Repository, absent Issue, whitespace identities, missing source, newer head, another repository and mismatched file.

## Counterexamples

A receipt belongs to another file, or two matching but malformed file IDs are treated as valid historical evidence.

## Known Limitations

A native transaction fixture checks the real adapter's scope, keys, reads and writes. SDK grants, transaction retries and storage availability need the existing Information E2E and publication laws.

## Unresolved Design Decisions

No replacement or restoration of missing evidence is implied.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { createHash } from 'node:crypto'
import { matchesFileRevision } from '../../../src/contexts/operations/domain/resource-information-asset.vo.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { withFirestoreAttemptScope } from '../../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import {
  contentFileRevisionExists,
  pinnedRevision,
  readFileRevision,
} from '../../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts'
import { issueEvidenceWriter } from '../../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-issue-evidence.server.ts'

const id = 'RES-REF-01'
const original = {
  repositoryId: 'repo',
  fileId: 'file',
  title: 'original',
  version: 1,
  file: { path: 'private/object', name: 'source.pdf', size: 2, sha256: 'digest' },
}
const next = { ...original, title: 'edited', version: 2 }
const proof = { repositoryId: 'repo', fileId: 'file', revisionId: 'one', issueId: 'issue' }
type History = {
  name: string
  request?: Partial<{ repositoryId: string; fileId: unknown; revisionId: unknown; issueId: string }>
  row?: Partial<{ repositoryId: string; fileId: unknown }>
  absent?: boolean
  access?: 'denied' | 'archived'
  issueRepo?: string | null
  rowKey?: string
  unlink?: 'present' | 'absent'
  failure?: boolean
}
const histories: Array<History> = [
  { name: 'original retained' },
  { name: 'latest selected explicitly', request: { revisionId: 'head' } },
  { name: 'latest cannot replace original', absent: true },
  { name: 'revoked', access: 'denied' },
  { name: 'archived write denied', access: 'archived' },
  { name: 'wrong work scope', issueRepo: 'other' },
  { name: 'missing issue', issueRepo: null },
  { name: 'unlink existing exact evidence', unlink: 'present' },
  { name: 'unlink absent exact evidence', unlink: 'absent' },
  { name: 'wrong file', row: { fileId: 'other' } },
  { name: 'wrong source scope', row: { repositoryId: 'other' } },
  { name: 'other requested scope', request: { repositoryId: 'other' } },
  { name: 'unknown revision', request: { revisionId: 'missing' } },
  { name: 'empty scope', request: { repositoryId: '' }, row: { repositoryId: '' } },
  { name: 'empty revision', request: { revisionId: '' } },
  { name: 'invalid document path', request: { revisionId: 'a/b' } },
  { name: 'leading slash cannot alias root revision', request: { revisionId: '/one' } },
  { name: 'trailing slash cannot alias root revision', request: { revisionId: 'one/' } },
  { name: 'double slash document path', request: { revisionId: 'a//b' } },
  { name: 'non-string revision locator', request: { revisionId: 1 } },
  {
    name: 'nested document is not a revision key',
    request: { revisionId: 'a/b/c' },
    rowKey: 'a/b/c',
  },
  {
    name: 'invalid revision cannot reach a failing provider',
    request: { revisionId: '' },
    failure: true,
  },
  { name: 'blank matched revision', request: { revisionId: ' ' }, rowKey: ' ' },
  { name: 'missing work', request: { issueId: ' ' } },
  { name: 'provider failure', failure: true },
  ...['', ' ', undefined, null, 0].map((fileId, i) => ({
    name: 'malformed matched identity ' + i,
    request: { fileId },
    row: { fileId },
  })),
]
function issueRepository(h: History) {
  return h.issueRepo === null ? undefined : (h.issueRepo ?? 'repo')
}
function facts(h: History) {
  return {
    request: { ...proof, ...h.request },
    revisions: new Map<string, unknown>([
      ...(h.absent ? [] : [[h.rowKey ?? 'one', { ...original, ...h.row }] as const]),
      ['head', next],
    ]),
  }
}
oracleProperty<History, unknown>({
  id,
  law: {
    statement:
      'A reference needs live authority and the exact source, scope, asset and revision. Return identity only. Missing or different evidence cannot validate the work.',
    authority: 'Resource Information',
    limits:
      'Current read facts and a source-authorized attempt; actual grants and commits are Emulator obligations.',
  },
  owns: ['src/contexts/operations/domain/resource-information-asset.vo.ts#matchesFileRevision'],
  histories,
  label: (h) => h.name,
  // The documented key and scope select a receipt. A fixed reference also needs a valid exact asset.
  model(h) {
    const { request, revisions } = facts(h)
    const stored =
      typeof request.revisionId === 'string'
        ? (revisions.get(request.revisionId) as typeof original | undefined)
        : undefined
    const receipt = stored?.repositoryId === request.repositoryId ? stored : undefined
    const absentKeys = [request.repositoryId, request.revisionId, request.fileId].some(
      (key) => typeof key !== 'string' || !key.trim(),
    )
    const valid = !absentKeys && receipt !== undefined && receipt.fileId === request.fileId
    // A revision document key locates one document in the root fileRevisions collection.
    // A nested provider path cannot establish this source fact, even with matching row fields.
    const topLevel =
      typeof request.revisionId === 'string' &&
      request.revisionId !== '' &&
      request.revisionId.split('/').length === 1
    const sourceReceipt = topLevel ? receipt : undefined
    const sourceValid = topLevel && valid
    const providerFailure = topLevel && h.failure
    const evidenceRef = {
      repositoryId: request.repositoryId,
      issueId: request.issueId,
      fileId: request.fileId,
      revisionId: request.revisionId,
    }
    const evidenceKey = createHash('sha256')
      .update(JSON.stringify([request.issueId, request.revisionId]))
      .digest('hex')
    const reads: Array<unknown> = Array.from({ length: topLevel ? (h.failure ? 1 : 3) : 0 }, () => [
      'get',
      'fileRevisions',
      request.revisionId,
    ])
    reads.push(['access', true, request.repositoryId])
    if (!h.access) reads.push(['get', 'issues', request.issueId, 'repositoryId'])
    const eligible =
      !h.access && issueRepository(h) === request.repositoryId && Boolean(request.issueId.trim())
    if (eligible && topLevel) reads.push(['get', 'fileRevisions', request.revisionId])
    const confirmed = eligible && sourceValid && !h.failure
    if (confirmed && h.unlink) reads.push(['get', 'issueEvidence', evidenceKey])
    const linked = confirmed && h.unlink !== 'absent'
    if (linked)
      reads.push(
        h.unlink
          ? ['delete', 'issueEvidence', evidenceKey]
          : ['set', 'issueEvidence', evidenceKey, evidenceRef],
      )
    return [
      providerFailure
        ? 'provider error'
        : [sourceReceipt ?? null, sourceValid ? sourceReceipt : null, sourceValid],
      providerFailure && eligible ? 'provider error' : linked,
      [receipt !== undefined, valid],
      reads,
    ]
  },
  async driver(h, observe) {
    const { request, revisions } = facts(h)
    // The persisted/transport boundary may pass a malformed runtime value despite its static contract.
    const revisionId = request.revisionId as string
    const reads: Array<unknown> = []
    const doc = (collection: string, key: string) => {
      // Model SDK relative paths: reject empty, doubled, or non-document paths;
      // accept aliases with leading/trailing slashes and odd-component nested documents.
      if (typeof key !== 'string' || !key || key.includes('//'))
        throw Error('invalid document path')
      const segments = key.split('/').filter(Boolean)
      if (segments.length % 2 === 0) throw Error('invalid document path')
      return { collection, key: segments.join('/') }
    }
    const db = {
      collection: (name: string) => ({ doc: (key: string) => doc(name, key) }),
      runTransaction: (work: (tx: Transaction) => Promise<unknown>) => work(tx),
    } as unknown as Firestore
    const tx = {
      get: (ref: ReturnType<typeof doc>) => {
        if (ref.collection === 'issues')
          return Promise.resolve({
            get: (field: string) => {
              reads.push(['get', ref.collection, ref.key, field])
              return ref.key === request.issueId && field === 'repositoryId'
                ? issueRepository(h)
                : undefined
            },
          })
        reads.push(['get', ref.collection, ref.key])
        if (ref.collection === 'issueEvidence')
          return Promise.resolve({ exists: h.unlink === 'present' })
        if (h.failure) return Promise.reject(new Error('provider'))
        const row = ref.collection === 'fileRevisions' ? revisions.get(ref.key) : undefined
        return Promise.resolve({ data: () => row })
      },
      set: (ref: ReturnType<typeof doc>, row: unknown) =>
        reads.push(['set', ref.collection, ref.key, row]),
      delete: (ref: ReturnType<typeof doc>) => reads.push(['delete', ref.collection, ref.key]),
    } as unknown as Transaction
    let source: unknown
    try {
      source = await withFirestoreAttemptScope(db, tx, async (attempt) => [
        (await readFileRevision(attempt, request.repositoryId, revisionId)) ?? null,
        (await pinnedRevision(
          attempt,
          request.repositoryId,
          request.fileId as string,
          revisionId,
        )) ?? null,
        await contentFileRevisionExists(
          attempt,
          request.repositoryId,
          request.fileId as string,
          revisionId,
        ),
      ])
    } catch (e) {
      source =
        e instanceof Error && e.message === 'provider' ? 'provider error' : 'unexpected error'
    }
    const auth = (() => ({
      scope: (native: Transaction, access: { repositoryId: string }) => {
        reads.push(['access', native === tx, access.repositoryId])
        return Promise.resolve(
          h.access === 'denied' ? undefined : { archived: h.access === 'archived' },
        )
      },
    })) as unknown as Parameters<typeof issueEvidenceWriter>[0]
    const write = issueEvidenceWriter(auth, contentFileRevisionExists, db, {
      repositoryId: request.repositoryId,
      subject: 'actor',
      ownerId: 'owner',
      ownerVersion: null,
      ownerGeneration: 1,
    })
    let linked: unknown
    try {
      linked = await write({
        ...request,
        revisionId,
        fileId: request.fileId as string,
        action: h.unlink ? 'unlink' : 'link',
      })
    } catch (e) {
      linked =
        e instanceof Error && e.message === 'provider' ? 'provider error' : 'unexpected error'
    }
    // The Issue writes the exact identity and no content, and never writes on a denied result.
    const row = revisions.get(revisionId) as typeof original | undefined
    let verdicts: unknown
    try {
      verdicts = [
        matchesFileRevision(request.repositoryId, revisionId, row),
        matchesFileRevision(request.repositoryId, revisionId, row, {
          fileId: request.fileId as string,
        }),
      ]
    } catch {
      verdicts = 'unexpected error'
    }
    observe('proof', [source, linked, verdicts, reads])
  },
  check: (_, trace, want) =>
    differs('proof', id, trace, [{ checkpoint: 'proof', value: want }]) ?? pass,
  calibrations: [
    {
      name: 'replace pinned result with latest',
      law: id,
      history: { enumerated: 0 },
      corrupt: (trace) =>
        trace.map((observation) => {
          const value = observation.value
          if (!Array.isArray(value) || !Array.isArray(value[0])) return observation
          const [receipt, , valid] = value[0]
          return { ...observation, value: [[receipt, next, valid], ...value.slice(1)] }
        }),
    },
  ],
})
