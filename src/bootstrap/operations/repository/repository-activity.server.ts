import { activeParticipationPointer } from '../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-active-participation.server.ts'
import { humanRecords } from '../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-human.server.ts'
import { dispatchActivityResult } from '../../../contexts/communication/adapters/outbound/messaging/messaging-activity.adapter.ts'
import { telegramDelivery } from '../telegram/telegram-activity.server.ts'
import { repositoryEventBus } from '../../events/bootstrap-repository-event-bus.server.ts'
/** @publicServerContract */
import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import { readAccountMembershipsInScope } from '../account/account-collaboration.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository-main.server.ts'
import { repositoryActivityAccess } from '../resource/human/resource-access.server.ts'
import {
  listEligibleActivities,
  operateParticipation,
  readOwnActiveParticipation,
} from '../../../contexts/operations/contracts/workforce-application.api.ts'
import type {
  Access,
  ActivityScope,
} from '../../../contexts/operations/contracts/workforce-public.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import type {
  ActivityInput,
  RepositoryEventBus,
} from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import {
  activityReader,
  participationCommand,
  participationQuery,
  readOwnActivity,
} from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-activity.server.ts'

const stores = { pointer: activeParticipationPointer, records: humanRecords }

/** The trusted actor is the only subject; no client-supplied source or user identity is accepted. */
export function readOwnRepositoryActivity({ subject }: Principal) {
  const db = adminFirestore()
  return readOwnActivity(
    stores,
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
function activity(
  db: ReturnType<typeof adminFirestore>,
  authorize: (attempt: TransactionScope, target: ActivityScope) => Promise<Access | undefined>,
  bus: Pick<RepositoryEventBus<TransactionScope>, 'publish' | 'dispatch'>,
  subject: string,
  input: ActivityInput,
  deliver?: (event: { repositoryId: string; id: string }) => Promise<unknown>,
) {
  return operateParticipation(subject, input, {
    snapshot: (work) => readFirestoreSnapshot(db, work),
    unitOfWork: firestoreUnitOfWork(db),
    authorize,
    query: (scope, check) => participationQuery(stores, scope, subject, input, check),
    command: (scope, write, check, publish) =>
      participationCommand(stores, scope, subject, write, check, publish),
    publish: (scope, event) => bus.publish(scope, event),
    dispatch: (event) => dispatchActivityResult(event, () => bus.dispatch(event), deliver),
    now: Date.now,
  })
}

export function performActivity(
  { subject }: Principal,
  input: ActivityInput,
  events: Pick<RepositoryEventBus<TransactionScope>, 'publish' | 'dispatch'> = repositoryEventBus(),
  delivery = telegramDelivery(),
) {
  return activity(
    adminFirestore(),
    (scope, { repositoryId, ownerId }) =>
      repositoryActivityAccess(scope, repositoryId, subject, ownerId),
    events,
    subject,
    input,
    'notifySelf' in input && input.notifySelf ? delivery : undefined,
  )
}

export { repositoryActivityAccess as authorizeRepositoryCheckIn }
