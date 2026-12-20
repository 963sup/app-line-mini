import {
  decideTeamChange,
  decideTeamLink,
} from '../domain/organization-structure-team-change.policy.ts'
import type { TeamCommand } from '../domain/organization-structure-team-change.policy.ts'
import type { TeamManagement } from '../ports/outbound/organization-manage-teams.out-port.ts'

export async function manageTeams(
  subject: string,
  input: TeamCommand,
  services: TeamManagement,
): Promise<
  { status: 'ok'; version: number } | { status: 'forbidden' | 'conflict' | 'invalid' | 'not-found' }
> {
  const { accountId, expectedVersion } = input
  const state = await services.read(accountId)
  if (state?.id !== accountId) return { status: 'forbidden' }
  const local = decideTeamChange(
    state,
    subject,
    input.action === 'create' ? { ...input, incarnation: crypto.randomUUID() } : input,
    services.mayManage,
  )
  const result =
    local.status === 'enterprise'
      ? decideTeamLink(
          state,
          subject,
          local,
          await services.read(local.enterpriseId),
          services.mayManage,
        )
      : local
  if (result.status !== 'remove' && result.status !== 'save') return result
  const saved =
    result.status === 'remove'
      ? await services.removeTeam(accountId, expectedVersion, result.id, result.teams)
      : await services.save(accountId, expectedVersion, result.patch, result.guard)
  return saved ? { status: 'ok', version: expectedVersion + 1 } : { status: 'conflict' }
}
