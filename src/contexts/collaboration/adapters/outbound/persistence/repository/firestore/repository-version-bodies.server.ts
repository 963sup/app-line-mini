import type { DocumentReference, Transaction } from 'firebase-admin/firestore'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import {
  inlineVersionUnits,
  snapshotLanguages,
} from '../../../../../contracts/repository-persistence.api.ts'
import type { VersionState } from '../../../../../contracts/repository-persistence.api.ts'

const partSize = 512 * 1024
type Body = { hash: string; parts: number }
type Commit = VersionState['commits'][number]
type StoredEntry =
  | Commit['snapshot'][number]
  | {
      kind: 'data'
      content: Body
      resourceId: string
      sourceRepositoryId: string
      revisionId: string
    }
type History = Omit<VersionState, 'commits'> & {
  commits: Array<Omit<Commit, 'snapshot'> & { snapshot: Array<StoredEntry> }>
}

function part(root: DocumentReference, hash: string, index: number) {
  return root.firestore
    .collection('repositoryVersionBodies')
    .doc(stableTupleKey([root.id, hash, index]))
}

/** Keep small histories inline. Larger snapshots carry one locator per long value.
 * Every destination, including forks, owns its chunks in the same transaction as HEAD. */
export function storeHistory(
  tx: Transaction,
  root: DocumentReference,
  state: VersionState,
  known: ReadonlySet<string> = new Set(),
) {
  // Logical UTF-8 payload size, counted once per retained data revision in this repository.
  // External file/wiki references and storage metadata do not belong to the version body.
  const revisions = new Set<string>()
  let retainedBytes = 0
  for (const commit of state.commits)
    for (const entry of commit.snapshot) {
      if (entry.kind !== 'data') continue
      const key = JSON.stringify([entry.sourceRepositoryId, entry.resourceId, entry.revisionId])
      if (revisions.has(key)) continue
      revisions.add(key)
      retainedBytes += Buffer.byteLength(entry.content)
    }
  const saved = new Map<string, Body>()
  return {
    ...state,
    retainedBytes,
    commits: state.commits.map((commit) => ({
      ...commit,
      snapshot: commit.snapshot.map((entry) => {
        if (entry.kind !== 'data' || entry.content.length <= inlineVersionUnits) return entry
        let body = saved.get(entry.content)
        if (!body) {
          const hash = stableTupleKey([entry.content])
          // Encode the JSON string, including unpaired UTF-16 surrogates, before splitting bytes.
          const bytes = Buffer.from(JSON.stringify(entry.content))
          body = { hash, parts: Math.ceil(bytes.length / partSize) }
          saved.set(entry.content, body)
          if (!known.has(hash))
            for (let i = 0; i < body.parts; i++)
              tx.set(part(root, hash, i), {
                bytes: bytes.subarray(i * partSize, (i + 1) * partSize),
              })
        }
        return { ...entry, content: body }
      }),
    })),
  }
}

/** Read each body once per repository snapshot. A missing part must never become empty text. */
export async function loadHistory(
  tx: Transaction,
  root: DocumentReference,
  known?: Set<string>,
): Promise<VersionState | undefined> {
  const stored = (await tx.get(root)).data() as (History & { retainedBytes?: number }) | undefined
  if (!stored) return
  const { retainedBytes, ...state } = stored
  if (retainedBytes !== undefined && (!Number.isSafeInteger(retainedBytes) || retainedBytes < 0))
    throw Error('Invalid retained bytes')
  return { ...state, commits: await hydrateCommits(tx, root, state.commits, known) }
}

/** Read only the default head's data bodies for an authorized detail projection. */
export async function primaryDocumentLanguage(
  tx: Transaction,
  root: DocumentReference,
  history: Pick<History, 'branches' | 'defaultBranch' | 'commits'>,
) {
  const head = history.branches.find(
    (branch) => branch.name === history.defaultBranch,
  )?.headCommitId
  if (head === null) return null
  const commit = history.commits.find((item) => item.id === head)
  if (!head || !commit) throw Error('Invalid default branch head')
  const [current] = await hydrateCommits(tx, root, [commit])
  const languages = snapshotLanguages(current.snapshot)
  return (
    Object.keys(languages).sort((a, b) => languages[b] - languages[a] || a.localeCompare(b))[0] ??
    null
  )
}

async function hydrateCommits(
  tx: Transaction,
  root: DocumentReference,
  stored: History['commits'],
  known?: Set<string>,
) {
  const bodies = new Map<string, Promise<string>>()
  async function readVerifiedHistoryBody({ hash, parts }: Body) {
    if (!/^[a-f0-9]{64}$/.test(hash) || !Number.isSafeInteger(parts) || parts < 1 || parts > 8)
      throw Error('Invalid history locator')
    const docs = await tx.getAll(...Array.from({ length: parts }, (_, i) => part(root, hash, i)))
    const source: unknown = JSON.parse(
      Buffer.concat(
        docs.map((doc) => {
          const bytes: unknown = doc.get('bytes')
          if (!Buffer.isBuffer(bytes)) throw Error('Missing history body')
          return bytes
        }),
      ).toString('utf8'),
    )
    if (typeof source !== 'string' || stableTupleKey([source]) !== hash)
      throw Error('History body mismatch')
    known?.add(hash)
    return source
  }
  return Promise.all(
    stored.map(async (commit) => ({
      ...commit,
      snapshot: await Promise.all(
        commit.snapshot.map(async (entry) => {
          if (entry.kind !== 'data') return entry
          const value = entry.content
          if (typeof value === 'string') return { ...entry, content: value }
          if (!bodies.has(value.hash)) bodies.set(value.hash, readVerifiedHistoryBody(value))
          return { ...entry, content: await bodies.get(value.hash)! }
        }),
      ),
    })),
  )
}
