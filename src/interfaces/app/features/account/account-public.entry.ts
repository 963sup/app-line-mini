import { lazy } from 'react'

export const AccountGovernance = lazy(async () => ({
  default: (await import('./governance/account-governance.view')).AccountGovernance,
}))

export const TeamSettings = lazy(async () => ({
  default: (await import('./team/account-team-settings.view')).TeamSettings,
}))

export const AccountManagement = lazy(async () => ({
  default: (await import('./ownership/account-management.view')).AccountManagement,
}))

export { Gists } from './gists/account-gists.view'
export { Sponsors } from './sponsors/account-sponsors.view'
export { TeamVisibility } from './team/account-team-visibility.view'

export { EnterpriseOrganizations } from './ownership/account-enterprise-admission.view'
