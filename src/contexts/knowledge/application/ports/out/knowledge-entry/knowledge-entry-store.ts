import type { UnitOfWork } from '../../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'
import type { KnowledgeEntryCommand } from '../../../../domain/knowledge-entry/knowledge-entry.ts'
import type { KnowledgeEntry } from '../../../../domain/knowledge-entry/knowledge-entry.ts'

/** Both operations participate in the transaction that reads the current source authorization. */
export interface KnowledgeEntryStore {
  /** Null means this ID belongs to an earlier repository ownership generation. */
  read(): Promise<KnowledgeEntry | null | undefined>
  save(record: KnowledgeEntry): void
}

/** Source eligibility, evidence and record are observed inside the same accepted attempt. */
export interface KnowledgeEntryDependencies {
  unitOfWork: UnitOfWork
  repository(
    scope: TransactionScope,
    repositoryId: string,
    subject: string,
  ): Promise<
    | {
        ownerId: string
        ownerGeneration: number
        archived: boolean
        ownerAccess?: { canManage: boolean }
      }
    | undefined
  >
  store(
    scope: TransactionScope,
    command: KnowledgeEntryCommand,
    ownerGeneration: number,
  ): KnowledgeEntryStore
  evidenceExists(
    scope: TransactionScope,
    repositoryId: string,
    reference: KnowledgeEntry['evidence'],
  ): Promise<boolean>
}
