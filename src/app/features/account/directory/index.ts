import { lazy } from 'react'

export const AccountSwitcher = lazy(() => import('./account-switcher'))
export { useAccountDirectory } from './account-directory'
export const CreateOwnerAccount = lazy(async () => ({
  default: (await import('../ownership/create-owner-account')).CreateOwnerAccount,
}))
