import { lazy } from 'react'

export { useInterfaceLocaleMenu } from './interface-locale'

export const OwnProfileStatusDialog = lazy(async () => ({
  default: (await import('./status-dialog')).OwnProfileStatusDialog,
}))
export { useWorkPreference } from './work-preference'
