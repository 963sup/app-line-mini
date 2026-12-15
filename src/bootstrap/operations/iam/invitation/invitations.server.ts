import type { Principal } from '../../../../core/identity/principal.ts'
import { accountInvitations } from '../invitations.server.ts'
import type {
  InvitationCommand,
  InvitationQuery,
} from '../../../../contexts/iam/contracts/index.ts'
import * as repositories from '../../repository/invitation-access.server.ts'

export function readInvitationsForActor(actor: Principal, input: InvitationQuery) {
  return accountInvitations(repositories).query(actor.subject, input)
}

export function writeInvitationForActor(actor: Principal, input: InvitationCommand) {
  return accountInvitations(repositories).command(actor.subject, input)
}
