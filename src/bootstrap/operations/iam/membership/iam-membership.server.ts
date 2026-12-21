import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { platformTeams } from '../../account/account-teams.server.ts'
import {
  changeTeamMembership,
  readMembers,
  setMembershipVisibility,
} from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type {
  EligibilityCommand,
  MembersQuery,
  MembershipCommand,
} from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { platformOwnership } from '../../account/account-ownership.server.ts'

export async function changeOwnerEligibilityForActor(
  actor: Principal,
  input:
    | EligibilityCommand
    | {
        action: 'membership-visibility'
        accountId: string
        userId: string
        visible: boolean
        expectedVersion: number
      },
) {
  if (input.action === 'membership-visibility')
    return setMembershipVisibility(actor.subject, input, await platformTeams())
  const services = await platformOwnership()
  return services.change(actor.subject, input)
}

export async function changeTeamMembershipForActor(actor: Principal, input: MembershipCommand) {
  return changeTeamMembership(actor.subject, input, await platformTeams())
}

export async function readMembersForActor({ subject }: Principal, input: MembersQuery) {
  const { read } = await platformTeams()
  return readMembers(subject, input, read)
}
