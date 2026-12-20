import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreInvitations } from '../../../dependencies/iam/firestore/iam-invitations.server.ts'
import type {
  InvitationCommand,
  InvitationQuery,
} from '../../../../contexts/governance/contracts/iam-application.api.ts'
import * as repositories from '../../repository/repository-invitation-access.server.ts'

export function readInvitationsForActor(actor: Principal, input: InvitationQuery) {
  return firestoreInvitations(adminFirestore(), repositories).query(actor.subject, input)
}

export function writeInvitationForActor(actor: Principal, input: InvitationCommand) {
  return firestoreInvitations(adminFirestore(), repositories).command(actor.subject, input)
}
