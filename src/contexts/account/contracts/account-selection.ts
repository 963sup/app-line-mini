import { governedAccountKind } from '../domain/ownership/governed-account.ts'

export function isAccountId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 512 && value.trim().length > 0
}

const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const ownerPattern = new RegExp('^(enterprise|organization):' + uuid + '$')
const teamPattern = new RegExp('^(enterprise|organization):' + uuid + '/' + uuid + '$')

export function isOwnerAccountId(value: unknown): value is string {
  return typeof value === 'string' && ownerPattern.test(value)
}

export function isOrganizationId(value: unknown): value is string {
  return isOwnerAccountId(value) && governedAccountKind(value) === 'Organization'
}

/** Validate the complete Enterprise identifier at a public boundary. */
export function isEnterpriseId(value: unknown): value is string {
  return isOwnerAccountId(value) && governedAccountKind(value) === 'Enterprise'
}

export function isTeamId(value: unknown): value is string {
  return typeof value === 'string' && teamPattern.test(value)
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
