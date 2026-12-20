import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { platformTeams } from '../../account/account-teams.server.ts'
import { readMembers } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { MembersQuery } from '../../../../contexts/governance/contracts/organization-application.api.ts'

export async function readMembersForActor({ subject }: Principal, input: MembersQuery) {
  const { read } = await platformTeams()
  return readMembers(subject, input, read)
}
