import { lazy } from 'react'

export type { MiniAppAccount } from '../../../../contexts/governance/contracts/iam-client.api'

export { useRefreshOwnerMembers } from './membership/iam-use-refresh-owner-members.model'
export { Members } from './membership/iam-members.view'

export const AccessInvitations = lazy(async () => ({
  default: (await import('./grant/iam-access-invitations.view')).AccessInvitations,
}))

export const RepositorySummaryInvitation = lazy(async () => ({
  default: (await import('./grant/iam-access-invitations.view')).RepositorySummaryInvitation,
}))
