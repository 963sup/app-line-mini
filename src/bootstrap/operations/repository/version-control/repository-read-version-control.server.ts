import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import {
  readVersionControl,
  readVersionResource,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type {
  VersionResource,
  VersionScope,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreVersionControl } from '../../../dependencies/repository/firestore/repository-version-control.server.ts'

/** Read the viewer's bounded repository version projection through its source port. */
export function readVersionControlForActor(actor: Principal, input: VersionScope) {
  return readVersionControl(
    actor.subject,
    input,
    firestoreVersionControl(adminFirestore(), { ...input, subject: actor.subject }),
  )
}

export function readVersionResourceForActor(
  actor: Principal,
  input: { ownerId: string; repositoryId: string },
  query: VersionResource,
) {
  const source = { ...input, subject: actor.subject }
  return readVersionResource(source, query, firestoreVersionControl(adminFirestore(), source))
}
