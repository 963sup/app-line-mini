import { lazy } from 'react'

export const AccountGovernance = lazy(async () => ({
  default: (await import('./account-governance.view')).AccountGovernance,
}))

export const TeamSettings = lazy(async () => ({
  default: (await import('../team/account-team-settings.view')).TeamSettings,
}))

export const AccountManagement = lazy(async () => ({
  default: (await import('../ownership/account-management.view')).AccountManagement,
}))
