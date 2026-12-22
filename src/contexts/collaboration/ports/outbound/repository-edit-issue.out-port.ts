import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type { UnitOfWork } from '../../../../core/transaction/transaction-unit-of-work.core.ts'
import type { Issue } from '../../domain/repository-issue-detail.entity.ts'
import type { IssueContentRevision } from '../../domain/repository-issue.aggregate.ts'
import type { RepositoryEventBus } from '../../contracts/repository-public.api.ts'

export type IssueEditTarget = {
  subject: string
  ownerId: string
  repositoryId: string
  issueNumber: number
}
export type IssueEditFacts = { issue: Issue; canWrite: boolean; archived: boolean }
export type IssueContentPatch = Pick<
  Issue,
  | 'workflowStatus'
  | 'issueFields'
  | 'issueType'
  | 'title'
  | 'body'
  | 'contentRevision'
  | 'updatedAt'
  | 'mentionedUserIds'
  | 'collaborationRevision'
>

/** Consumer-owned storage port. Read, save history and stage the event within the same live scope. */
export interface EditIssueDependencies {
  unitOfWork: UnitOfWork
  events: RepositoryEventBus<TransactionScope>
  reportDeliveryError: (error: unknown) => void
  read: (scope: TransactionScope, target: IssueEditTarget) => Promise<IssueEditFacts | undefined>
  mentions: (scope: TransactionScope, repositoryId: string, body: string) => Promise<Array<string>>
  save: (
    scope: TransactionScope,
    issue: Issue,
    patch: IssueContentPatch,
    history: IssueContentRevision,
  ) => void | Promise<void>
}
