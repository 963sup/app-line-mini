import { lazy } from 'react'

export const AccountGovernance = lazy(async () => ({
  default: (await import('./account-governance')).AccountGovernance,
}))

export const TeamSettings = lazy(async () => ({
  default: (await import('../team/team-settings')).TeamSettings,
}))

export const AccountManagement = lazy(async () => ({
  default: (await import('../ownership/account-management')).AccountManagement,
}))
