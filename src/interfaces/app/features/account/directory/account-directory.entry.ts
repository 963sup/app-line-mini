import { lazy } from 'react'

export const AccountSwitcher = lazy(() => import('./account-switcher.view'))
export { useAccountDirectory } from './account-directory.model'
export const CreateOwnerAccount = lazy(async () => ({
  default: (await import('../ownership/account-create-owner-account.view')).CreateOwnerAccount,
}))
