import type { Principal } from '../../../../core/identity/principal.ts'
import {
  projectVersionResource,
  readVersionControl,
} from '../../../../contexts/repository/contracts/application.ts'
import type {
  VersionResource,
  VersionScope,
} from '../../../../contexts/repository/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import { firestoreVersionControl } from '../../../dependencies/repository/firestore/version-control.server.ts'

/** Read the viewer's bounded repository version projection through its source port. */
export function readVersionControlForActor(actor: Principal, input: VersionScope) {
  return readVersionControl(
    actor.subject,
    input,
    firestoreVersionControl(adminFirestore(), { ...input, subject: actor.subject }),
  )
}

export async function readVersionResourceForActor(
  actor: Principal,
  input: { ownerId: string; repositoryId: string },
  query: VersionResource,
) {
  const view = await readVersionControlForActor(actor, { ...input, subject: actor.subject })
  return view.status === 'ok' ? projectVersionResource(view, query) : view
}
