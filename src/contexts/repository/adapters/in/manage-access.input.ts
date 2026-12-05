import { resourceFields } from '../../../../integrations/http/operation.ts'
import { isOrganizationId, isTeamId } from '../../../account/contracts/index.ts'
import type { Command } from '../../application/commands/manage-access.ts'

export function parse(input: unknown): Command & { organizationId: string } {
  const { organizationId, action } = resourceFields(input, ['organizationId', 'action'])
  if (!isOrganizationId(organizationId))
    throw Error('需要組織識別')
  if (action === 'inspect') return { organizationId, action }
  const { expectedVersion, permission } = input as Record<string, unknown>
  if (
    typeof expectedVersion !== 'number' ||
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 1
  )
    throw Error('無效的版本')
  const base = { organizationId, expectedVersion }
  if (action === 'set-base' && (permission === 'none' || permission === 'read'))
    return { ...base, action, permission }
  if (action === 'grant' || action === 'revoke') {
    const { repositoryId, teamId } = resourceFields(input, ['repositoryId', 'teamId'])
    if (isTeamId(teamId) && teamId.startsWith(organizationId + '/'))
      return { ...base, action, repositoryId, teamId }
  }
  throw Error('無效的 Repository 授權操作')
}
