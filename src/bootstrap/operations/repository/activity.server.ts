import { matchesExpectedSubject } from '../../../core/authorization/expected-subject.ts'
import { repositoryEventBus } from '../../events/repository-event-bus.server.ts'
/** @publicServerContract */
import type { Principal } from '../../../core/identity/principal.ts'
import { readAccountMembershipsInScope } from '../account/collaboration.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'
import { repositoryActivityAccess } from '../resource/human/access.server.ts'
import {
  listEligibleActivities,
  operateParticipation,
  participationHandlers,
  readOwnActiveParticipation,
} from '../../../contexts/resource/contracts/application.ts'
import type {
  Access,
  ActivityScope,
  ActivityWrite,
} from '../../../contexts/resource/contracts/index.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import {
  adminFirestore,
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/index.server.ts'
import type {
  ActivityInput,
  RepositoryEventBus,
} from '../../../contexts/repository/contracts/index.ts'
import {
  activityReader,
  participationCommand,
  participationQuery,
  readOwnActivity,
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
  return readFirestoreSnapshot(db, (scope) => {
    const reader = activityReader(scope, firestoreRepositories)
    return listEligibleActivities(subject, {
      memberships: () => readAccountMembershipsInScope(scope, subject),
      visible: (ownerId) => reader.visible(ownerId, subject),
      authorize: ({ ownerId, repositoryId }) =>
        repositoryActivityAccess(scope, repositoryId, subject, ownerId),
    })
  })
}

/** Bind the common Human command and snapshot to Repository sessions and event delivery. */
export function activity(
  db: ReturnType<typeof adminFirestore>,
  authorize: (attempt: TransactionScope, target: ActivityScope) => Promise<Access | undefined>,
  bus: RepositoryEventBus<TransactionScope>,
  subject: string,
  input: ActivityInput,
) {
  return operateParticipation(subject, input, {
    snapshot: (work) => readFirestoreSnapshot(db, work),
    unitOfWork: firestoreUnitOfWork(db),
    authorize,
    query: (scope, check) => participationQuery(scope, subject, input, check),
    command: (scope, write, check, publish) =>
      participationCommand(scope, subject, write, check, publish),
    publish: (scope, event) => bus.publish(scope, event),
    dispatch: (event) => bus.dispatch(event),
    now: Date.now,
  })
}

export function performActivity(
  { subject }: Principal,
  input: ActivityInput,
  events: RepositoryEventBus<TransactionScope> = repositoryEventBus(),
) {
  if (!matchesExpectedSubject(subject, input.expectedSubject))
    return Promise.resolve({ status: 'forbidden' } as const)
  return activity(
    adminFirestore(),
    (scope, { repositoryId, ownerId }) =>
      repositoryActivityAccess(scope, repositoryId, subject, ownerId),
    events,
    subject,
    input,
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
  return participationHandlers.recordParticipation(
    participationCommand(
      scope,
      subject,
      input,
      ({ repositoryId, ownerId }) =>
        repositoryActivityAccess(scope, repositoryId, subject, ownerId),
      (event) => events.publish(scope, event),
    ),
    subject,
    input,
    access,
    Date.now(),
  )
}
