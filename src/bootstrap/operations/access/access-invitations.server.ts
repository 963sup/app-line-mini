import { withPrincipal } from '../account/principal.server.ts'
import { accountInvitations } from '../iam/invitations.server.ts'
import type { InvitationCommand, InvitationQuery } from '../../../contexts/iam/contracts/index.ts'
import * as repositories from '../repository/invitation-access.server.ts'
export function readInvitations(request: Request, query: InvitationQuery) {
  return withPrincipal(request, query, (actor, input) =>
    accountInvitations(repositories).query(actor.subject, input),
  )
}
export function writeInvitation(request: Request, command: InvitationCommand) {
  return withPrincipal(request, command, (actor, input) =>
    accountInvitations(repositories).command(actor.subject, input),
  )
}
