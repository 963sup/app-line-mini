import type { UnitOfWork } from '../../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type { KnowledgeEntry, KnowledgeEntryCommand } from '../../contracts/resource-public.api.ts'

/** Both operations participate in the transaction that reads the current source authorization. */
export interface KnowledgeEntryStore {
  /** Null blocks an existing record with a different identity or ownership generation. */
  read: () => Promise<KnowledgeEntry | null | undefined>
  save: (record: KnowledgeEntry) => void
}

/** Source eligibility, evidence and record are observed inside the same accepted attempt. */
export interface KnowledgeEntryDependencies {
  unitOfWork: UnitOfWork
  repository: (
    scope: TransactionScope,
    repositoryId: string,
    subject: string,
  ) => Promise<
    | {
        ownerId: string
        ownerGeneration: number
        archived: boolean
        ownerAccess?: { canManage: boolean }
      }
    | undefined
  >
  store: (
    scope: TransactionScope,
    command: KnowledgeEntryCommand,
    ownerGeneration: number,
  ) => KnowledgeEntryStore
  evidenceExists: (
    scope: TransactionScope,
    repositoryId: string,
    reference: KnowledgeEntry['evidence'],
  ) => Promise<boolean>
}
