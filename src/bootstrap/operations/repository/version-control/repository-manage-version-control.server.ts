import { repositoryEventBus } from '../../../events/bootstrap-repository-event-bus.server.ts'
import { createHash, randomUUID } from 'node:crypto'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { manageVersionControl } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { VersionCommand } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreVersionControl } from '../../../dependencies/repository/firestore/repository-version-control.server.ts'

/** Bind a trusted actor and stable transaction-retry facts to one named source intent. */
export function manageVersionControlForActor(actor: Principal, input: VersionCommand) {
  return manageVersionControl(
    actor.subject,
    input,
    firestoreVersionControl(
      adminFirestore(),
      { ...input, subject: actor.subject },
      input.requestId,
      repositoryEventBus(),
    ),
    {
      id: randomUUID(),
      at: Date.now(),
      fingerprint: createHash('sha256').update(JSON.stringify(input)).digest('hex'),
    },
  )
}
