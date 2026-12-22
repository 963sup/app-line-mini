import { isEnterpriseId, isOrganizationId } from './organization-account-selection.schema.ts'
import { teamId, versionedAccountTarget } from './organization-ownership-input.schema.ts'
import type { TeamCommand } from '../domain/organization-structure-team-change.policy.ts'

export function parseManageTeamsInput(value: unknown): TeamCommand {
  const { accountId, expectedVersion, data } = versionedAccountTarget(value)
  const { action, name } = data
  if (action === 'creation-policy' && typeof data.membersCanCreateTeams === 'boolean')
    return { action, accountId, expectedVersion, membersCanCreateTeams: data.membersCanCreateTeams }
  if (
    accountId.startsWith('enterprise:') &&
    (action === 'create' || action === 'visibility') &&
    data.visible === false
  )
    throw Error('企業團隊不支援私密設定')
  if (action === 'affiliate' || action === 'detach') {
    if (!isOrganizationId(accountId) || !isEnterpriseId(data.enterpriseId))
      throw Error('組織只能加入或離開企業')
    return { accountId, expectedVersion, action, enterpriseId: data.enterpriseId }
  }
  const id = teamId(data.teamId)
  if (action === 'link' || action === 'unlink') {
    if (!isOrganizationId(accountId) || !isEnterpriseId(id.split('/')[0]))
      throw Error('只能連結企業團隊')
    return { accountId, expectedVersion, action, teamId: id }
  }
  if (
    !id.startsWith(accountId + '/') ||
    (data.parentTeamId != null && !teamId(data.parentTeamId).startsWith(accountId + '/'))
  )
    throw Error('團隊與上層團隊必須屬於相同帳戶')
  if (action === 'visibility' && typeof data.visible === 'boolean')
    return { action, accountId, teamId: id, expectedVersion, visible: data.visible }
  const review = data.review
  if (
    action === 'set-parent' &&
    (review === 'request' || review === 'approve' || review === 'reject' || review === 'cancel')
  )
    return {
      action,
      accountId,
      expectedVersion,
      teamId: id,
      parentTeamId: teamId(data.parentTeamId),
      review,
    }
  if (action === 'set-parent')
    return {
      accountId,
      expectedVersion,
      action,
      teamId: id,
      parentTeamId: data.parentTeamId === null ? null : teamId(data.parentTeamId),
    }
  if (action === 'delete') return { accountId, expectedVersion, action, teamId: id }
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
    return {
      action,
      accountId,
      expectedVersion,
      teamId: id,
      ...details,
      name: name.trim(),
      ...(typeof data.notifications === 'boolean' && { notifications: data.notifications }),
    }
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
