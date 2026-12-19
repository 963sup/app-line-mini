import { ownershipTarget, teamId, versionedAccountTarget } from '../../ownership-input.ts'
import type { TeamCommand } from '../../../application/ports/in/team/manage-teams.ts'

export function parseManageTeamsInput(value: unknown): TeamCommand {
  const { accountId, expectedVersion, data } = versionedAccountTarget(value)
  const { action, name } = data
  if (action === 'affiliate' || action === 'detach')
    return {
      accountId,
      expectedVersion,
      action,
      enterpriseId: ownershipTarget({ accountId: data.enterpriseId }).accountId,
    }
  const id = teamId(data.teamId)
  if (action === 'visibility' && typeof data.visible === 'boolean')
    return { action, accountId, teamId: id, expectedVersion, visible: data.visible }
  if (action === 'set-parent')
    return {
      accountId,
      expectedVersion,
      action,
      teamId: id,
      parentTeamId: data.parentTeamId === null ? null : teamId(data.parentTeamId),
    }
  if (action === 'link' || action === 'unlink' || action === 'delete')
    return { accountId, expectedVersion, action, teamId: id }
  if (
    (action !== 'create' && action !== 'rename') ||
    typeof name !== 'string' ||
    !name.trim() ||
    name.trim().length > 120
  )
    throw new Error('無效的團隊操作')
  if (
    data.description !== undefined &&
    (typeof data.description !== 'string' || data.description.trim().length > 512)
  )
    throw new Error('無效的團隊描述')
  const details = data.description === undefined ? {} : { description: data.description.trim() }
  if (action === 'rename')
    return { action, accountId, expectedVersion, teamId: id, ...details, name: name.trim() }
  return {
    action,
    accountId,
    expectedVersion,
    teamId: id,
    ...details,
    name: name.trim(),
    ...(data.visible === true && { visible: true }),
    parentTeamId: data.parentTeamId === undefined ? undefined : teamId(data.parentTeamId),
  }
}

/** Legacy direct calls still pass unparsed team edits. Other intents have been parsed at ingress. */
export function validatedTeamCommand(input: TeamCommand) {
  if (input.action !== 'create' && input.action !== 'delete' && input.action !== 'rename')
    return input
  try {
    return parseManageTeamsInput(input)
  } catch {
    return undefined
  }
}
