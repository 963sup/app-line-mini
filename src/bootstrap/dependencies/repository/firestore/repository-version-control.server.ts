import { collaborationRoutes } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import { firestoreEventPublisher } from '../../../../infrastructure/messaging/event-bus/repository/event-bus-repository-event-bus.server.ts'
import { firestoreVersionControl as sourceVersionControl } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-version-control.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
export const firestoreVersionControl = sourceVersionControl.bind(
  undefined,
  firestoreRepositories,
  firestoreEventPublisher(collaborationRoutes),
)
