/** @publicServerContract */
import { canReadPublicRepositorySummary } from '../iam/account-access.server.ts'
import { recentClosures } from '../../dependencies/repository/firestore/pulse.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'
import { firestoreIssues } from '../../dependencies/repository/firestore/issue.server.ts'
import { firestoreFiles } from '../../dependencies/repository/firestore/files.server.ts'
import { recordIssueClosure } from '../../dependencies/repository/firestore/action-run.server.ts'
import { prepareStarRemoval } from '../../dependencies/repository/firestore/stars.server.ts'
import { firestoreEventBus } from '../../../infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import type {
  IssueAssignment,
  IssueClosed,
  IssueSource,
  ReadableIssueSource,
  RepositoryAccessTarget,
  RepositoryEventBus,
  RepositoryEventSubscription,
} from '../../../contexts/repository/contracts/index.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

export function readRepositoryOwner(id: string, subject: string): Promise<string | undefined> {
  return firestoreRepositories(adminFirestore()).readableOwner(id, subject)
}

export async function readRepositoryList(
  ownerId: string,
  subject: string,
): Promise<{ id: string; name: string }[]> {
  return (await firestoreRepositories(adminFirestore()).list(ownerId, subject)).map(
    ({ id, name }) => ({ id, name }),
  )
}

/** Returns minimal search summaries backed by the actor's current direct repository grants. */
export function readDirectRepositoryList(subject: string) {
  return firestoreRepositories(adminFirestore()).listDirectlyAccessible(subject)
}

export async function readRepositorySummary(
  scope: TransactionScope,
  id: string,
  subject: string,
): Promise<{ ownerId: string; name: string; archived: boolean } | undefined> {
  const { db, transaction } = firestoreTransaction(scope)
  const repository = await firestoreRepositories(db).readable(id, subject, transaction)
  if (repository)
    return {
      ownerId: repository.ownerId,
      name: repository.name,
      archived: Boolean(repository.archived),
    }
}

export async function readRepositoryWriteState(
  scope: TransactionScope,
  target: RepositoryAccessTarget,
): Promise<{ archived: boolean } | undefined> {
  const { db, transaction } = firestoreTransaction(scope)
  const repository = await firestoreRepositories(db).scope(transaction, target)
  if (repository) return { archived: Boolean(repository.archived) }
}

export async function createIssueFromDraft(
  scope: TransactionScope,
  target: RepositoryAccessTarget,
  issueId: string,
  title: string,
): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  const { repositoryId: id, ...access } = target
  return Boolean(await firestoreIssues(db).create(transaction, { id, ...access }, issueId, title))
}

export function readIssueSource(
  scope: TransactionScope,
  id: string,
): Promise<IssueSource | undefined> {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreIssues(db).readSource(transaction, id)
}

export function readVisibleIssueSource(
  scope: TransactionScope,
  id: string,
  subject: string,
): Promise<ReadableIssueSource | undefined> {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreIssues(db).readableSource(transaction, id, subject)
}

export function findRepositoryIssueId(
  scope: TransactionScope,
  repositoryId: string,
  number: number,
): Promise<string | undefined> {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreIssues(db).findIssueId(transaction, repositoryId, number)
}

export function listIssueAssignments(
  scope: TransactionScope,
  recipientId: string,
): Promise<(IssueAssignment & { id: string })[]> {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreIssues(db).listAssignments(transaction, recipientId)
}

export function findIssueAssignment(
  scope: TransactionScope,
  issueId: string,
  version: number,
  subject: string,
): Promise<(IssueAssignment & { id: string }) | undefined> {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreIssues(db).findAssignment(transaction, issueId, version, subject)
}

export function hasOwnedRepositories(scope: TransactionScope, ownerId: string): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreRepositories(db).hasOwnedRepositories(transaction, ownerId)
}

export async function readRepositoryNotificationState(scope: TransactionScope, id: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const repository = await firestoreRepositories(db).read(id, transaction)
  if (!repository) return
  return {
    ownerId: repository.ownerId,
    incarnation: String(repository.ownerGeneration ?? 0),
    public: canReadPublicRepositorySummary(repository),
    archived: Boolean(repository.archived),
  }
}

export async function prepareRepositoryAccountRemoval(
  scope: TransactionScope,
  subject: string,
): Promise<{ apply: () => void }> {
  const { db, transaction } = firestoreTransaction(scope)
  const [removeStars, removeAssignments, removeDirectAccess] = await Promise.all([
    prepareStarRemoval(db, transaction, subject),
    firestoreIssues(db).prepareAssigneeRemoval(transaction, subject),
    firestoreRepositories(db).prepareDirectAccessRemoval(transaction, scope, subject),
  ])
  return {
    apply() {
      firestoreTransaction(scope)
      removeDirectAccess()
      removeStars()
      removeAssignments.apply()
    },
  }
}

export async function repositoryFileRevisionExists(
  scope: TransactionScope,
  repositoryId: string,
  fileId: string,
  revisionId: string,
): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  return Boolean(await firestoreFiles(db).revision(transaction, repositoryId, fileId, revisionId))
}

export function recordRepositoryClosureAction(scope: TransactionScope, event: IssueClosed) {
  const { db, transaction } = firestoreTransaction(scope)
  recordIssueClosure(db, transaction, event)
}

export function repositoryEvents(
  subscribers: RepositoryEventSubscription<TransactionScope>[],
): RepositoryEventBus<TransactionScope> & { retryPending(): Promise<number> } {
  return firestoreEventBus(adminFirestore(), subscribers)
}

/** Resolve a page of Issue links using the current transaction and source authorization. */
export async function readVisibleIssueSources(
  scope: TransactionScope,
  ids: readonly string[],
  subject: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreIssues(db).readableSources(transaction, ids, subject)
}

export async function readRecentClosures(
  scope: TransactionScope,
  repositoryId: string,
  subject: string,
  since: number,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return recentClosures(db, transaction, repositoryId, subject, since)
}
