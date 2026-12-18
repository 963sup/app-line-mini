import { lazy } from 'react'

const EndSessions = lazy(async () => ({ default: (await import('./end-sessions')).EndSessions }))
export { EndSessions }
export { SignOutButton } from './sign-out-button'
