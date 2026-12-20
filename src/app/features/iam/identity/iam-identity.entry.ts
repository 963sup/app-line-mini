import { lazy } from 'react'

const EndSessions = lazy(async () => ({
  default: (await import('./iam-end-sessions.view')).EndSessions,
}))
export { EndSessions }
export { SignOutButton } from './iam-sign-out-button.view'
