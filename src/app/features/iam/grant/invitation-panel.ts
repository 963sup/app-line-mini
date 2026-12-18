import { lazy } from 'react'

export const AccessInvitations = lazy(async () => ({
  default: (await import('./access-invitations')).AccessInvitations,
}))

export const RepositorySummaryInvitation = lazy(async () => ({
  default: (await import('./access-invitations')).RepositorySummaryInvitation,
}))
