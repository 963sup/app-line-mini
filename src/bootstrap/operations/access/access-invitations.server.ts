import { withPrincipal } from '../account/principal.server.ts'
import type { InvitationCommand, InvitationQuery } from '../../../contexts/iam/contracts/index.ts'
import {
  readInvitationsForActor,
  writeInvitationForActor,
} from '../iam/invitation/invitations.server.ts'

export function readInvitations(request: Request, query: InvitationQuery) {
  return withPrincipal(request, query, readInvitationsForActor)
}

export function writeInvitation(request: Request, command: InvitationCommand) {
  return withPrincipal(request, command, writeInvitationForActor)
}
