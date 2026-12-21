/** @publicServerContract */
import {
  readCollaborationParticipantPage as participantPage,
  prepareRepositoryAccountRemoval as prepareRemoval,
  readVisibleCollaborationSource as visibleSource,
} from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreRepositoryContentPage } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-resource-page.server.ts'
import { issueCollaboration } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-issue.server.ts'
import {
  prepareDirectAccessRemoval,
  repositoryReader,
} from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository-main.server.ts'
import { scopedVersionReader } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-version-control.server.ts'
import {
  readDiscussionNotificationSource,
  readDiscussionParticipantPage,
} from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-discussions.server.ts'
import { firestoreIssues } from '../../dependencies/repository/firestore/repository-issue.server.ts'
import { prepareStarRemoval } from '../../dependencies/repository/firestore/repository-stars.server.ts'
import { firestoreEventBus } from '../../../infrastructure/messaging/event-bus/repository/event-bus-repository-event-bus.server.ts'
import type {
  ReadVisibleIssueSources,
  RepositoryAccessTarget,
  RepositoryEventBus,
  RepositoryEventSubscription,
} from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'

export { hasOwnedRepositories } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'
export {
  recordClosureAttempt as recordRepositoryActionAttempt,
  recordIssueClosure as recordRepositoryClosureAction,
} from '../../dependencies/repository/firestore/repository-action-run.server.ts'

/** Bind one provider, never an attempt. Every call resolves its own caller's active scope. */
const issueSources = issueCollaboration(firestoreIssues)
export const {
  createRepositoryIssue,
  readIssueSource,
  readVisibleIssueSource,
  findRepositoryIssueId,
  listIssueAssignments,
  findIssueAssignment,
  readIssueParticipantPage,
} = issueSources
export const readVisibleIssueSources: ReadVisibleIssueSources<TransactionScope> =
  issueSources.readVisibleIssueSources

export function readRepositoryOwner(id: string, subject: string): Promise<string | undefined> {
  return firestoreRepositories(adminFirestore()).readableOwner(id, subject)
}

export async function readRepositoryList(
  ownerId: string,
  subject: string,
): Promise<Array<{ id: string; name: string }>> {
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
  const result = await repositoryReader(scope, firestoreRepositories).readableScope(id, subject)
  if (!result) return
  const { repository, canWrite, ownerAccess } = result
  return {
    ownerId: repository.ownerId,
    ownerGeneration: repository.ownerGeneration,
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
  const repository = await repositoryReader(scope, firestoreRepositories).scope(target)
  if (repository) return { archived: Boolean(repository.archived) }
}

/** Scope facts do not authorize a channel action. Each source applies its own eligibility policy. */
export async function readRepositoryScopeState(scope: TransactionScope, id: string) {
  return repositoryReader(scope, firestoreRepositories).scopeState(id)
}

export function prepareRepositoryAccountRemoval(scope: TransactionScope, subject: string) {
  return prepareRemoval(scope, subject, {
    stars: prepareStarRemoval,
    assignments: issueSources.prepareAssigneeRemoval,
    access: prepareDirectAccessRemoval.bind(undefined, firestoreRepositories),
  })
}

export function repositoryEvents(
  subscribers: Array<RepositoryEventSubscription<TransactionScope>>,
): RepositoryEventBus<TransactionScope> & { retryPending: () => Promise<number> } {
  return firestoreEventBus(adminFirestore(), subscribers)
}

export function readRepositoryContentPage(
  input: Parameters<typeof firestoreRepositoryContentPage>[2],
) {
  return firestoreRepositoryContentPage(firestoreRepositories, adminFirestore(), input)
}

/** Reauthorize an inbox reference through the owning resource; no visibility granted by Thread state. */
export async function readVisibleCollaborationSource(
  scope: TransactionScope,
  kind: 'issue' | 'discussion' | 'pull',
  repositoryId: string,
  resourceId: string,
  subject: string,
) {
  return visibleSource(scope, kind, repositoryId, resourceId, subject, {
    issue: readVisibleIssueSource,
    discussion: readDiscussionNotificationSource.bind(undefined, firestoreRepositories),
    repository: readRepositorySummary,
    versions: (attempt) => scopedVersionReader(attempt, firestoreRepositories),
  })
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
  return participantPage(
    kind,
    readIssueParticipantPage,
    readDiscussionParticipantPage,
    scope,
    repositoryId,
    resourceId,
    occurredAt,
    revision,
    after,
  )
}

export function readRepositoryWorkAccess(scope: TransactionScope, id: string, subject: string) {
  return repositoryReader(scope, firestoreRepositories).permission(id, subject)
}
