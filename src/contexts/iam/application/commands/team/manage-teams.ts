import { permitsOwnerAction } from '../../../domain/relationship/ownership.ts'
import { canAdvanceVersion } from '../../../../../core/resource/version.ts'
import type { TeamCommand } from '../../ports/in/team/manage-teams.ts'
import { changeEnterpriseAffiliation } from '../../../domain/relationship/affiliation.ts'
import { governedAccountKind } from '../../../domain/relationship/governance-namespace.ts'
import { maintainsTeam } from '../../../domain/relationship/membership.ts'
import { changeTeams } from '../../../domain/account/team.ts'
import type { TeamManagement, TeamStructure } from '../../ports/out/team/manage-teams.ts'

export async function manageTeams(
  subject: string,
  input: TeamCommand,
  services: TeamManagement,
): Promise<
  { status: 'ok'; version: number } | { status: 'forbidden' | 'conflict' | 'invalid' | 'not-found' }
> {
  const { accountId, expectedVersion } = input
  const state = await services.read(accountId)
  if (
    state?.id !== accountId ||
    (!permitsOwnerAction(subject, state, services.mayManage) &&
      !(
        (input.action === 'rename' || input.action === 'visibility') &&
        maintainsTeam(subject, state, input.teamId)
      ))
  )
    return { status: 'forbidden' }
  if (state.version !== expectedVersion || !canAdvanceVersion(expectedVersion))
    return { status: 'conflict' }
  let patch: TeamStructure
  let guard: { id: string; version: number } | undefined
  if (
    input.action === 'create' ||
    input.action === 'set-parent' ||
    input.action === 'rename' ||
    input.action === 'delete' ||
    input.action === 'visibility'
  ) {
    const decision = changeTeams(
      accountId,
      state.teams ?? [],
      input.action === 'create'
        ? { ...input, creator: subject, incarnation: crypto.randomUUID() }
        : input,
    )
    if (decision.status !== 'ok') return { status: decision.status }
    if (input.action === 'delete')
      return (await services.removeTeam(accountId, expectedVersion, input.teamId, decision.teams))
        ? { status: 'ok', version: expectedVersion + 1 }
        : { status: 'conflict' }
    patch = { teams: decision.teams }
  } else {
    const enterpriseId = 'enterpriseId' in input ? input.enterpriseId : input.teamId.split('/')[0]
    if (state.kind !== 'Organization' || governedAccountKind(enterpriseId) !== 'Enterprise')
      return { status: 'invalid' }
    const enterprise = await services.read(enterpriseId)
    if (
      enterprise?.id !== enterpriseId ||
      enterprise.kind !== 'Enterprise' ||
      !permitsOwnerAction(subject, enterprise, services.mayManage)
    )
      return { status: 'forbidden' }
    guard = { id: enterpriseId, version: enterprise.version }
    const decision = changeEnterpriseAffiliation(state, enterpriseId, enterprise.teams ?? [], input)
    if (decision.status !== 'ok') return { status: decision.status }
    patch = decision.patch
  }
  return (await services.save(accountId, expectedVersion, patch, guard))
    ? { status: 'ok', version: expectedVersion + 1 }
    : { status: 'conflict' }
}
