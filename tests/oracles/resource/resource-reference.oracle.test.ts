/*
# Pinned work evidence

## Purpose
Prevent a revoked reference or a newer revision from supplying evidence for the original work.

## Scope
Explicit pinning and resolution of current source facts in the calling transaction.

## Laws
### RES-REF-01
A reference needs live authority and the exact source, scope, asset and revision. Return identity only. Missing or different evidence cannot validate the work.

## Authority
Resource Information fixed references and Repository issue evidence.

## Invariants
The original work and purpose must be present. The resolver asks for the pinned ID and uses the caller's attempt.

## State Transitions
Pin with permission, re-read a version, then validate an issue proof in an authorized transaction.

## Edge Cases
Whitespace, removed source, newer head, another scope, mismatched file, changed source kind.

## Counterexamples
The current head belongs to the correct file but is not the requested revision.

## Known Limitations
The Issue use case must supply a live scope. This does not prove actual Firestore lookup or storage availability.

## Unresolved Design Decisions
No replacement or restoration of missing evidence is implied.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { transactionScopeBrand } from '../../../src/core/transaction/transaction-scope.core.ts'
import {
  resolveIssueEvidence,
  resolveReference,
} from '../../../src/contexts/operations/application/resource-resolve-reference.query.ts'
import { pinReference } from '../../../src/contexts/operations/domain/resource-information-reference.vo.ts'
import type {
  SourceVersion,
  WorkReference,
} from '../../../src/contexts/operations/domain/resource-information-reference.vo.ts'

const id = 'RES-REF-01'
const original = {
  source: 'Content',
  scope: { kind: 'Repository', id: 'repo' },
  assetId: 'file',
  revision: 'one',
} as const
const expected = { ...original, workId: 'issue', purpose: 'issue-evidence' }
const row = { repositoryId: 'repo', fileId: 'file' }
type History = {
  name: string
  change?: Partial<SourceVersion>
  request?: Partial<WorkReference>
  issue?: typeof row
  pin?: boolean
  absent?: boolean
  resolved?: boolean
  valid?: boolean
}
const histories: Array<History> = [
  { name: 'latest instead of pinned', change: { revision: 'two' }, issue: row, valid: true },
  { name: 'original', issue: row, resolved: true, valid: true },
  { name: 'revoked', absent: true, pin: false },
  { name: 'another file', change: { assetId: 'other' }, issue: { ...row, fileId: 'other' } },
  {
    name: 'another repository',
    change: { scope: { kind: 'Repository', id: 'other' } },
    issue: { ...row, repositoryId: 'other' },
  },
  { name: 'scope type', change: { scope: { kind: 'User', id: 'repo' } } },
  { name: 'source type', change: { source: 'Repository' } },
  { name: 'missing work', request: { workId: ' ' } },
  { name: 'missing purpose', request: { purpose: '' } },
  { name: 'missing revision', request: { revision: ' ' }, change: { revision: ' ' } },
  { name: 'missing file', request: { assetId: '' }, change: { assetId: '' } },
  {
    name: 'missing scope',
    request: { scope: { kind: 'Repository', id: '' } },
    change: { scope: { kind: 'Repository', id: '' } },
  },
]
oracleProperty<History, unknown>({
  id,
  law: {
    statement:
      'A reference needs live authority and the exact source, scope, asset and revision. Return identity only. Missing or different evidence cannot validate the work.',
    authority: 'Resource Information',
    limits: 'Current read facts and a source authorized attempt.',
  },
  owns: [
    'src/contexts/operations/domain/resource-information-reference.vo.ts#canUseReference',
    'src/contexts/operations/domain/resource-information-reference.vo.ts#pinReference',
    'src/contexts/operations/domain/resource-information-reference.vo.ts#confirmedReference',
    'src/contexts/operations/application/resource-resolve-reference.query.ts#resolveReference',
    'src/contexts/operations/application/resource-resolve-reference.query.ts#resolveIssueEvidence',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [
    h.pin === false ? null : expected,
    h.resolved ? expected : null,
    h.valid ?? false,
    [
      [h.request?.assetId ?? 'file', h.request?.revision ?? 'one'],
      [true, 'repo', 'one'],
    ],
  ],
  async driver(h, observe) {
    const attempt = { [transactionScopeBrand]: true } as const
    const calls: Array<unknown> = []
    try {
      const source = {
        ...original,
        bytes: 'private',
        scope: { ...original.scope, token: 'private' },
      }
      const pin = pinReference(source, 'issue', 'issue-evidence', h.pin ?? true)
      const resolved = await resolveReference({ ...expected, ...h.request }, (asset, revision) => {
        calls.push([asset, revision])
        return Promise.resolve(h.absent ? undefined : { ...source, ...h.change })
      })
      const valid = await resolveIssueEvidence(
        (tx, repo, revision) => {
          calls.push([tx === attempt, repo, revision])
          return Promise.resolve(h.issue)
        },
        attempt,
        'repo',
        { issueId: 'issue', fileId: 'file', revisionId: 'one' },
      )
      observe('proof', [pin ?? null, resolved ?? null, valid, calls])
    } catch {
      observe('proof', 'threw')
    }
  },
  check: (_, trace, want) =>
    differs('proof', id, trace, [{ checkpoint: 'proof', value: want }]) ?? pass,
  calibrations: [
    {
      name: 'replace revision',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [
        {
          checkpoint: 'proof',
          value: [
            expected,
            expected,
            true,
            [
              ['file', 'one'],
              [true, 'repo', 'one'],
            ],
          ],
        },
      ],
    },
  ],
})
