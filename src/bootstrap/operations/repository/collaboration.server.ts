/** @publicServerContract */
import { firestoreRepositoryContentPage } from '../../dependencies/repository/firestore/resource-page.server.ts'
import { canReadPublicRepositorySummary } from '../iam/account-access.server.ts'
import { recentClosures } from '../../dependencies/repository/firestore/pulse.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'
import { readPullNotificationSource } from '../../../contexts/repository/contracts/application.ts'
import { firestoreVersionControl } from '../../dependencies/repository/firestore/version-control.server.ts'
import {
  readDiscussionNotificationSource,
  readDiscussionParticipantPage,
} from '../../../infrastructure/persistence/repository/firestore/discussions.server.ts'
import { firestoreIssues } from '../../dependencies/repository/firestore/issue.server.ts'
import {
  recordIssueClosure,
  recordClosureAttempt,
} from '../../dependencies/repository/firestore/action-run.server.ts'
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

/** Lists only explicitly published summaries from the Repository source. */
export function readPublicRepositorySummaryPage(after: string | undefined, limit: number) {
  return firestoreRepositories(adminFirestore()).publicSummaryPage(after, limit)
}

export function readRepositorySummaryPage(
  ownerId: string,
  subject: string,
  page: { after?: string; inclusive?: boolean; limit: number },
) {
  return firestoreRepositories(adminFirestore()).summaryPage(ownerId, subject, page)
}

/** Returns minimal search summaries backed by the actor's current direct repository grants. */
export function readDirectRepositoryList(subject: string) {
  return firestoreRepositories(adminFirestore()).listDirectlyAccessible(subject)
}

/** A full-read scope with current IAM results, derived from the same Repository and membership facts. */
export async function readRepositorySummary(scope: TransactionScope, id: string, subject: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const result = await firestoreRepositories(db).readableScope(transaction, id, subject)
  if (!result) return
  const { repository, canWrite, ownerAccess } = result
  return {
    ownerId: repository.ownerId,
    ownerGeneration: repository.ownerGeneration ?? 0,
    name: repository.name,
    archived: Boolean(repository.archived),
    canWrite,
    ownerAccess,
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

/** Creates a Repository Issue in the caller's transaction using the source creation policy.
 * The caller supplies the accepted title and checks any additional eligibility for its own action.
 */
export async function createRepositoryIssue(
  scope: TransactionScope,
  target: RepositoryAccessTarget,
  issueId: string,
  title: string,
  body?: string,
): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  const { repositoryId: id, ...access } = target
  return Boolean(
    await firestoreIssues(db).create(
      transaction,
      { id, ...access },
      issueId,
      title,
      body ? { body } : {},
    ),
  )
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

/** Supplies scope facts for channels. Callers must apply the eligibility policy for the intended action. */
export async function readRepositoryScopeState(scope: TransactionScope, id: string) {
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

export function recordRepositoryClosureAction(scope: TransactionScope, event: IssueClosed) {
  const { db, transaction } = firestoreTransaction(scope)
  recordIssueClosure(db, transaction, event)
}

export function repositoryEvents(
  subscribers: RepositoryEventSubscription<TransactionScope>[],
): RepositoryEventBus<TransactionScope> & { retryPending(): Promise<number> } {
  return firestoreEventBus(adminFirestore(), subscribers)
}

/** Resolve Issue links against the current transaction. Repository hints can narrow reads and must match the source. */
export async function readVisibleIssueSources(
  scope: TransactionScope,
  input: readonly string[] | { byRepository: ReadonlyMap<string, readonly string[]> },
  subject: string,
  includeMilestones = false,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreIssues(db).readableSources(transaction, input, subject, includeMilestones)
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

export function readRepositoryContentPage(
  input: Parameters<typeof firestoreRepositoryContentPage>[1],
) {
  return firestoreRepositoryContentPage(adminFirestore(), input)
}

/** Source-owned observer for the existing repository-actions subscription. */
export function recordRepositoryActionAttempt(
  scope: TransactionScope,
  event: import('../../../contexts/repository/contracts/index.ts').RepositoryEvent,
  observation: import('../../../contexts/repository/contracts/persistence.ts').AttemptObservation,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return recordClosureAttempt(db, transaction, event, observation)
}

/** Page previously committed issue participants without crossing the consumer's transaction boundary. */
export function readIssueParticipantPage(
  scope: TransactionScope,
  repositoryId: string,
  id: string,
  occurredAt: number,
  revision: number,
  after?: string,
) {
  const { db } = firestoreTransaction(scope)
  return firestoreIssues(db).participantPage(scope, repositoryId, id, occurredAt, revision, after)
}

/** Reauthorize an inbox reference through the owning resource; no visibility granted by Thread state. */
export async function readVisibleCollaborationSource(
  scope: TransactionScope,
  kind: 'issue' | 'discussion' | 'pull',
  repositoryId: string,
  resourceId: string,
  subject: string,
) {
  if (kind === 'issue') {
    const issue = await readVisibleIssueSource(scope, resourceId, subject)
    return issue?.repositoryId === repositoryId ? issue : undefined
  }
  if (kind === 'discussion')
    return readDiscussionNotificationSource(
      firestoreRepositories,
      scope,
      repositoryId,
      resourceId,
      subject,
    )
  const repo = await readRepositorySummary(scope, repositoryId, subject)
  if (!repo) return undefined
  const { db } = firestoreTransaction(scope)
  const reader = firestoreVersionControl(db, {
    ownerId: repo.ownerId,
    repositoryId,
    subject,
  }).readerForScope(scope)
  const pull = await readPullNotificationSource(reader, repositoryId, resourceId, subject)
  return pull && { ...pull, repositoryId, ownerId: repo.ownerId, repositoryName: repo.name }
}
export function readCollaborationParticipantPage(
  scope: TransactionScope,
  kind: 'issue' | 'discussion' | 'pull',
  repositoryId: string,
  resourceId: string,
  occurredAt: number,
  revision: number,
  after?: string,
) {
  if (kind === 'issue')
    return readIssueParticipantPage(scope, repositoryId, resourceId, occurredAt, revision, after)
  if (kind === 'discussion')
    return readDiscussionParticipantPage(
      scope,
      repositoryId,
      resourceId,
      occurredAt,
      revision,
      after,
    )
  return Promise.resolve({ recipients: [] }) // Pull participants are captured by its bounded source write plan.
}
