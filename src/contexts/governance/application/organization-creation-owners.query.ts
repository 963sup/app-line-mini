import type { AccountDirectoryEntry } from '../contracts/organization-public.api.ts'
import type { TeamManagement } from '../ports/outbound/organization-manage-teams.out-port.ts'
import { permitsOwnerAction } from '../domain/organization-ownership.policy.ts'

/** A visible membership alone is insufficient for provisioning. Source commands decide again. */
export async function creationOwners(
  subject: string,
  kind: 'organization' | 'team' | 'project' | 'repository',
  directory: () => Promise<
    { status: 'ok'; accounts: Array<AccountDirectoryEntry> } | { status: 'forbidden' }
  >,
  writeOwner: (
    subject: string,
    organization?: string,
  ) => Promise<{ id: string; version?: number } | undefined>,
  teams: TeamManagement,
) {
  const result = await directory()
  if (result.status !== 'ok') return []
  const choices = []
  for (const row of result.accounts) {
    const { id, name } = row
    if (row.kind === 'User') {
      if (id === subject && kind !== 'team')
        choices.push({ id, label: '個人 · ' + name, version: 0 })
      continue
    }
    if (kind === 'organization') continue
    if (kind === 'team') {
      const state = await teams.read(id)
      if (!state || state.id !== id || state.kind !== row.kind) continue
      if (
        !permitsOwnerAction(subject, state, teams.mayManage) &&
        !(
          state.kind === 'Organization' &&
          state.membersCanCreateTeams !== false &&
          state.members.includes(subject)
        )
      )
        continue
      choices.push({
        id,
        label: (row.kind === 'Enterprise' ? '企業' : '組織') + ' · ' + name,
        version: state.version,
      })
    } else if (row.kind === 'Organization') {
      const owner = await writeOwner(subject, id)
      if (owner?.id === id && owner.version !== undefined)
        choices.push({ id, label: '組織 · ' + name, version: owner.version })
    }
  }
  return choices
}

export async function createdTeamExists(
  teams: TeamManagement,
  subject: string,
  accountId: string,
  teamId: string,
  name: string,
) {
  const state = await teams.read(accountId)
  return (
    state?.id === accountId &&
    !!state.teams?.some(
      (team) => team.id === teamId && team.name === name && team.members.includes(subject),
    )
  )
}
