import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { firestoreRepositories } from '../../../repository/composition/persistence.server.ts'
import type { ReadInbox } from '../../application/ports/out/read-inbox.ts'
import type { SetNoticeState } from '../../application/ports/out/set-notice-state.ts'

type Assignment = { issueId: string; version: number; recipientId: string; occurredAt: number }

export function firestoreInbox(db: Firestore, subject: string) {
  const assignments = db.collection('issueAssignments')
  const state = db.collection('notificationStates')
  const issues = db.collection('issues')
  const repositories = firestoreRepositories(db)

  async function source(transaction: Transaction, assignment: Assignment) {
    const issue = (await transaction.get(issues.doc(assignment.issueId))).data()
    if (!issue || typeof issue.repositoryId !== 'string') return undefined
    const repository = await repositories.readable(issue.repositoryId, subject, transaction)
    return (
      repository && {
        repositoryId: issue.repositoryId,
        ownerId: repository.ownerId,
        number: Number(issue.number),
        title: String(issue.title),
      }
    )
  }

  const read: ReadInbox = () =>
    db.runTransaction(
      async (transaction) => {
        const result = await transaction.get(assignments.where('recipientId', '==', subject))
        const entries = []
        for (const event of result.docs.sort(
          (a, b) =>
            Number(b.get('occurredAt')) - Number(a.get('occurredAt')) || a.id.localeCompare(b.id),
        )) {
          const assignment = event.data() as Assignment
          const metadata = await source(transaction, assignment)
          if (!metadata) continue
          const notice = await transaction.get(state.doc(event.id))
          entries.push({
            issueId: assignment.issueId,
            version: assignment.version,
            ...metadata,
            read: notice.get('read') === true,
            saved: notice.get('saved') === true,
            done: notice.get('done') === true,
          })
        }
        return entries
      },
      { readOnly: true },
    )

  const set: SetNoticeState = ({ issueId, version, field, value }) =>
    db.runTransaction(async (transaction) => {
      const key = createHash('sha256')
        .update(JSON.stringify([issueId, String(version), subject]))
        .digest('hex')
      const event = (await transaction.get(assignments.doc(key))).data() as Assignment | undefined
      if (!event || event.recipientId !== subject || !(await source(transaction, event)))
        return false
      transaction.set(state.doc(key), { [field]: value }, { merge: true })
      return true
    })
  return { read, set }
}
