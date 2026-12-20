import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreInvitations } from '../../../dependencies/iam/firestore/invitations.server.ts'
import type {
  InvitationCommand,
  InvitationQuery,
} from '../../../../contexts/governance/contracts/iam-application.api.ts'
import * as repositories from '../../repository/invitation-access.server.ts'

export function readInvitationsForActor(actor: Principal, input: InvitationQuery) {
  return firestoreInvitations(adminFirestore(), repositories).query(actor.subject, input)
}

export function writeInvitationForActor(actor: Principal, input: InvitationCommand) {
  return firestoreInvitations(adminFirestore(), repositories).command(actor.subject, input)
}
