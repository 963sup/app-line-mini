import { lazy } from 'react'

export const AccessInvitations = lazy(async () => ({
  default: (await import('./access-invitations')).AccessInvitations,
}))

export const CollaboratorInvitation = lazy(async () => ({
  default: (await import('./access-invitations')).CollaboratorInvitation,
}))
