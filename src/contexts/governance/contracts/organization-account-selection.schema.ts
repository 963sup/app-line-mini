import * as v from 'valibot'
import { resourceFieldSchema } from './organization-resource-fields.schema.ts'
import { isResourceField as isAccountId } from '../../../core/resource/resource-input.core.ts'
import { usernameTarget } from '../domain/organization-account-addressing.aggregate.ts'

import {
  isOrganizationId,
  isOwnerAccountId,
  isTeamId,
} from '../domain/organization-account-governed-account.entity.ts'

export {
  isOrganizationId,
  isOwnerAccountId,
  isTeamId,
  isEnterpriseId,
} from '../domain/organization-account-governed-account.entity.ts'

export { isAccountId, usernameTarget }
export const usernameScope = {
  subject: resourceFieldSchema,
  target: v.pipe(
    v.object({ kind: v.picklist(['User', 'Organization']), id: resourceFieldSchema }),
    v.check((value) => !!usernameTarget(value)),
  ),
}

export function parseAccountSelectionSearch(search: Record<string, unknown>): {
  workspace?: string
  team?: string
} {
  if (!isAccountId(search.workspace)) return {}
  return isOwnerAccountId(search.workspace) && isTeamId(search.team)
    ? { workspace: search.workspace, team: search.team }
    : { workspace: search.workspace }
}

export function organizationScope(input: unknown): { organizationId?: string } {
  if (!input || typeof input !== 'object' || !('organizationId' in input)) return {}
  const id = input.organizationId
  if (!isOrganizationId(id)) throw new Error('無效的組織識別')
  return { organizationId: id }
}
