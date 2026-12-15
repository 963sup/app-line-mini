import type { Principal } from '../../../../core/identity/principal.ts'
import { platformTeams } from '../../account/teams.server.ts'
import { readMembers } from '../../../../contexts/iam/contracts/application.ts'
import type { MembersQuery } from '../../../../contexts/iam/contracts/application.ts'

export async function readMembersForActor({ subject }: Principal, input: MembersQuery) {
  const { read } = await platformTeams()
  return readMembers(subject, input, read)
}
