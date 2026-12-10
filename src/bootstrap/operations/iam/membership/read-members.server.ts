import { platformTeams } from '../../account/teams.server.ts'
import { readMembers, type MembersQuery } from '../../../../contexts/iam/contracts/application.ts'

export async function readMembersForActor({ subject }: { subject: string }, input: MembersQuery) {
  const { read } = await platformTeams()
  return readMembers(subject, input, read)
}
