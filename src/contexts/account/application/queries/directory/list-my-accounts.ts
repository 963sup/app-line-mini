import type { AccountDirectory } from '../../ports/out/directory/list-my-accounts.ts'

import type { TeamSummary } from '../../../contracts/index.ts'

export async function listMyAccounts(
  subject: string,
  input: { accountId?: string; teamId?: string },
  directory: AccountDirectory,
  listTeams: (subject: string, accountId: string) => Promise<Array<TeamSummary>>,
) {
  const accounts = await directory(subject)
  if (input.accountId && !accounts.some((account) => account.id === input.accountId))
    return { status: 'forbidden' } as const
  const teams =
    input.accountId && input.accountId !== subject ? await listTeams(subject, input.accountId) : []
  if (input.teamId && !teams.some((team) => team.id === input.teamId))
    return { status: 'forbidden' } as const
  return { status: 'ok', accounts, teams } as const
}
