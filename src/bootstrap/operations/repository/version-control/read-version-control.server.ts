import type { Principal } from '../../../../core/identity/principal.ts'
import {
  readVersionControl,
  type VersionScope,
} from '../../../../contexts/repository/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreVersionControl } from '../../../dependencies/repository/firestore/version-control.server.ts'

/** Read the viewer's bounded repository version projection through its source port. */
export function readVersionControlForActor(actor: Principal, input: VersionScope) {
  return readVersionControl(
    actor.subject,
    input,
    firestoreVersionControl(adminFirestore(), { ...input, subject: actor.subject }),
  )
}
