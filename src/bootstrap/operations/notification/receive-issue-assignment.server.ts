/** @publicServerContract */
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { IssueAssigned } from '../../../contexts/repository/contracts/index.ts'
import { recordAssignment } from '../../../infrastructure/persistence/notification/firestore/thread.server.ts'
import { findIssueAssignment } from '../repository/collaboration.server.ts'

/** 在同一交易確認來源指派仍有效，再交由 Notification 保存接收者的紀錄。 */
export async function receiveIssueAssignment(scope: TransactionScope, event: IssueAssigned) {
  if (!(await findIssueAssignment(scope, event.issueId, event.version, event.recipientId))) return
  const { db, transaction } = firestoreTransaction(scope)
  return recordAssignment(db, transaction, event)
}
