import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import type { DocumentReference, Transaction } from 'firebase-admin/firestore'
import type {
  IssueLocalTimelineChange,
  IssueTimelineEvent,
} from '../../../../../contracts/repository-public.api.ts'

type LocalFact = IssueLocalTimelineChange & {
  repositoryId: string
  actorId: string
  occurredAt: number
}

/** Persist only a transition accepted by its owning command, in that command's transaction. */
export function recordIssueTimeline(
  tx: Transaction,
  issue: DocumentReference,
  repositoryId: string,
  actorId: string,
  change: IssueLocalTimelineChange,
) {
  const fact: LocalFact = { ...change, repositoryId, actorId, occurredAt: Date.now() }
  tx.create(issue.collection('issueTimeline').doc(), fact)
}

/** An Issue may move; do not disclose facts from a different source repository. */
export async function readIssueTimeline(
  tx: Transaction,
  issue: DocumentReference,
  repositoryId: string,
): Promise<Array<IssueTimelineEvent>> {
  const rows = await readCompleteView(
    tx,
    issue.collection('issueTimeline').where('repositoryId', '==', repositoryId),
  )
  return rows.docs.flatMap((doc) => {
    const { repositoryId: source, ...event } = doc.data() as LocalFact
    return source === repositoryId && Number.isFinite(event.occurredAt)
      ? [{ ...event, id: doc.id }]
      : []
  })
}
