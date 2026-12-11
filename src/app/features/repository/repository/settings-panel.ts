import { lazy } from 'react'
export const RepositorySettings = lazy(async () => ({
  default: (await import('./repository-settings')).RepositorySettings,
}))
export const NamedAccess = lazy(async () => ({
  default: (await import('../access/named-access')).NamedAccess,
}))
export const RepositoryAddressSettings = lazy(async () => ({
  default: (await import('./repository-address-settings')).RepositoryAddressSettings,
}))
