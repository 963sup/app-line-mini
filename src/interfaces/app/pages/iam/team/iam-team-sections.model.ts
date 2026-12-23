import {
  isEnterpriseId,
  isOrganizationId,
  isTeamId,
} from '../../../../../contexts/governance/contracts/organization-client.api'

export const teamTabs = {
  Enterprise: ['members', 'organizations', 'repositories', 'settings'],
  Organization: ['members', 'repositories', 'children', 'settings'],
} as const

export function teamSearch(raw: Record<string, unknown>): { setting?: 'integrations' } {
  return raw.setting === 'integrations' ? { setting: 'integrations' } : {}
}
export function validTeamPage(
  kind: keyof typeof teamTabs,
  id: string,
  teamId: string,
  page: string,
) {
  return (
    (kind === 'Enterprise' ? isEnterpriseId(id) : isOrganizationId(id)) &&
    isTeamId(id + '/' + teamId) &&
    teamTabs[kind].some((tab) => tab === page)
  )
}
