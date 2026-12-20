import { collaborationRoutes } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import { firestoreEventPublisher } from '../../../../infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { firestoreVersionControl } from '../../../../infrastructure/persistence/repository/firestore/version-control.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
const firestoreVersionControlWithSource = firestoreVersionControl.bind(
  undefined,
  firestoreRepositories,
  firestoreEventPublisher(collaborationRoutes),
)
export { firestoreVersionControlWithSource as firestoreVersionControl }
