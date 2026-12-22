import { lazy } from 'react'

const EndSessions = lazy(async () => ({
  default: (await import('./iam-end-sessions.view')).EndSessions,
}))
export { EndSessions }
export { SignOutButton } from './iam-sign-out-button.view'
export const DeleteAccount = lazy(async () => ({
  default: (await import('./iam-delete-account.view')).DeleteAccount,
}))
