import { parseUsername } from './organization-account-addressing.aggregate.ts'
import { isOrganizationId } from './organization-account-governed-account.entity.ts'

/** Candidate order is stable across transaction retries. Never use the display name as a lookup key. */
export function organizationLoginCandidates(id: string, displayName?: string) {
  if (!isOrganizationId(id)) return []
  const token = id.slice('organization:'.length).replaceAll('-', '').toLowerCase()
  const preferred = parseUsername(displayName?.trim().replace(/\s+/gu, '-'))
  const stem = preferred?.slice(0, 26).replace(/-$/, '') || 'org'
  const candidates = [preferred, stem + '-' + token.slice(0, 12), 'org-' + token]
  return [...new Set(candidates.map(parseUsername).filter((name) => name !== undefined))]
}
