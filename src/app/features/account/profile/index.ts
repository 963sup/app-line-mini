import { lazy } from 'react'

export { useInterfaceLocale } from './interface-locale'

export const OwnProfileStatusDialog = lazy(async () => ({
  default: (await import('./status-dialog')).OwnProfileStatusDialog,
}))
