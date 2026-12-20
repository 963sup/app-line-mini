import { lazy } from 'react'

export { useInterfaceLocaleMenu } from './account-interface-locale.view'

export const OwnProfileStatusDialog = lazy(async () => ({
  default: (await import('./account-status-dialog.view')).OwnProfileStatusDialog,
}))
