import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type {
  ThreadAssignment,
  ThreadState,
} from '../../domain/notification-inbox-thread.aggregate.ts'

/** The assignment fact, current eligibility and personal thread must share the consumer attempt. */
export interface IssueAssignmentDependencies {
  findIssueAssignment: (
    scope: TransactionScope,
    issueId: string,
    version: number,
    recipientId: string,
  ) => Promise<Omit<ThreadAssignment, 'repositoryId'> | undefined>
  accountUserExists: (scope: TransactionScope, recipientId: string) => Promise<boolean>
  readVisibleIssueSource: (
    scope: TransactionScope,
    issueId: string,
    recipientId: string,
  ) => Promise<{ repositoryId: string } | undefined>
  readThread: (
    scope: TransactionScope,
    event: ThreadAssignment,
    recipientId: string,
  ) => Promise<ThreadState | undefined>
  saveThread: (
    scope: TransactionScope,
    event: ThreadAssignment,
    recipientId: string,
    state: ThreadState,
  ) => void | Promise<void>
}
