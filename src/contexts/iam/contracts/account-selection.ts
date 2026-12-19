import * as v from 'valibot'
import {
  isResourceField as isAccountId,
  resourceFieldSchema,
} from '../../../core/resource/input.ts'
import type { UsernameTarget } from '../domain/username/username.ts'
import {
  isOrganizationId,
  isOwnerAccountId,
  isTeamId,
} from '../domain/ownership/governed-account.ts'

export {
  isOrganizationId,
  isOwnerAccountId,
  isTeamId,
  isEnterpriseId,
} from '../domain/ownership/governed-account.ts'

export { isAccountId }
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

/** Admit only a single Firebase UID or an existing-format Organization ID. Strip extra properties. */
export function usernameTarget(value: unknown): UsernameTarget | undefined {
  if (!value || typeof value !== 'object' || !('kind' in value) || !('id' in value)) return
  const { kind, id } = value
  if (kind === 'Organization' && isOrganizationId(id)) return { kind, id }
  if (
    kind === 'User' &&
    typeof id === 'string' &&
    id.trim() &&
    /^[^/]{1,128}$/.test(id) &&
    id !== '.' &&
    id !== '..'
  )
    return { kind, id }
}
