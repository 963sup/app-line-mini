import { matchesExpectedSubject } from '../../../core/authorization/expected-subject.ts'
import { repositoryEventBus } from '../../events/repository-event-bus.server.ts'
/** @publicServerContract */
import type { Principal } from '../../../core/identity/principal.ts'
import { readAccountMembershipsInScope } from '../account/collaboration.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'
import { repositoryActivityAccess } from '../resource/human/access.server.ts'
import {
  eligibleParticipation,
  participationHandlers,
  readOwnActiveParticipation,
} from '../../../contexts/resource/contracts/application.ts'
import type { ActivityWrite } from '../../../contexts/resource/contracts/index.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { adminFirestore, readFirestoreSnapshot } from '../../../infrastructure/index.server.ts'
import type {
  ActivityInput,
  RepositoryEventBus,
} from '../../../contexts/repository/contracts/index.ts'
import {
  activity,
  activityReader,
  readOwnActivity,
  writeRepositoryActivity,
} from '../../../infrastructure/persistence/repository/firestore/activity.server.ts'

/** The trusted actor is the only subject; no client-supplied source or user identity is accepted. */
export function readOwnRepositoryActivity({ subject }: Principal) {
  const db = adminFirestore()
  return readOwnActivity(
    db,
    (scope, { repositoryId, ownerId }) =>
      repositoryActivityAccess(scope, repositoryId, subject, ownerId),
    subject,
    readOwnActiveParticipation,
  )
}

/** Resolve personal and organization candidates from the same snapshot used to reauthorize them. */
export function listEligibleRepositoryActivities({ subject }: Principal, db = adminFirestore()) {
  return readFirestoreSnapshot(db, async (scope) => {
    const memberships = await readAccountMembershipsInScope(scope, subject)
    const owners = new Set([
      subject,
      ...memberships.filter(({ kind }) => kind === 'Organization').map(({ id }) => id),
    ])
    const store = activityReader(scope, firestoreRepositories)
    const groups = await Promise.all(
      [...owners].map(async (ownerId) =>
        (await store.visible(ownerId, subject)).map(({ id, name }) => ({
          ownerId,
          repositoryId: id,
          name,
        })),
      ),
    )
    const repositories = await eligibleParticipation(groups.flat(), ({ ownerId, repositoryId }) =>
      repositoryActivityAccess(scope, repositoryId, subject, ownerId),
    )
    return { status: 'ok' as const, repositories }
  })
}

export function performActivity(
  { subject }: Principal,
  input: ActivityInput,
  events: RepositoryEventBus<TransactionScope> = repositoryEventBus(),
) {
  if (!matchesExpectedSubject(subject, input.expectedSubject))
    return Promise.resolve({ status: 'forbidden' } as const)
  const notify =
    (input.action === 'check-in' || input.action === 'check-out') &&
    input.notifySelf === true &&
    input.expectedSubject === subject &&
    input.expectedOwnerGeneration !== undefined
      ? { ownerGeneration: input.expectedOwnerGeneration }
      : undefined
  const bus = notify
    ? {
        ...events,
        publish: (scope: TransactionScope, event: Parameters<typeof events.publish>[1]) => {
          if (event.type === 'activity.checked-in' || event.type === 'activity.checked-out')
            events.publish(scope, { ...event, privateResult: notify })
          else events.publish(scope, event)
        },
      }
    : events
  const db = adminFirestore()
  return activity(
    db,
    (scope, { repositoryId, ownerId }) =>
      repositoryActivityAccess(scope, repositoryId, subject, ownerId),
    bus,
    subject,
    input,
    participationHandlers,
  )
}

export function authorizeRepositoryCheckIn(
  scope: TransactionScope,
  repositoryId: string,
  subject: string,
  ownerId: string,
) {
  return repositoryActivityAccess(scope, repositoryId, subject, ownerId)
}

export function recordRepositoryCheckIn(
  scope: TransactionScope,
  access: NonNullable<Awaited<ReturnType<typeof authorizeRepositoryCheckIn>>>,
  events: RepositoryEventBus<TransactionScope>,
  subject: string,
  input: ActivityWrite,
) {
  return writeRepositoryActivity(
    scope,
    access,
    events,
    subject,
    input,
    ({ repositoryId, ownerId }) => repositoryActivityAccess(scope, repositoryId, subject, ownerId),
    participationHandlers,
  )
}
