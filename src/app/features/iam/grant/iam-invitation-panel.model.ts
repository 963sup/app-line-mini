import { lazy } from 'react'

export const AccessInvitations = lazy(async () => ({
  default: (await import('./iam-access-invitations.view')).AccessInvitations,
}))

export const RepositorySummaryInvitation = lazy(async () => ({
  default: (await import('./iam-access-invitations.view')).RepositorySummaryInvitation,
}))
