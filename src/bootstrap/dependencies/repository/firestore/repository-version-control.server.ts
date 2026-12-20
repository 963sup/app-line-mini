import { collaborationRoutes } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import { firestoreEventPublisher } from '../../../../infrastructure/messaging/event-bus/repository/event-bus-repository-event-bus.server.ts'
import { firestoreVersionControl } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-version-control.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
const firestoreVersionControlWithSource = firestoreVersionControl.bind(
  undefined,
  firestoreRepositories,
  firestoreEventPublisher(collaborationRoutes),
)
export { firestoreVersionControlWithSource as firestoreVersionControl }
