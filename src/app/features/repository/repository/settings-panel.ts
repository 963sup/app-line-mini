import { lazy } from 'react'

export const RepositoryAdvancedSettings = lazy(async () => ({
  default: (await import('./repository-settings')).RepositoryAdvancedSettings,
}))
export const RepositoryGeneral = lazy(async () => ({
  default: (await import('./repository-settings')).RepositoryGeneral,
}))
export const RepositoryVisibility = lazy(async () => ({
  default: (await import('./repository-settings')).RepositoryVisibility,
}))
export const NamedAccess = lazy(async () => ({
  default: (await import('../access/named-access')).NamedAccess,
}))
export const RepositoryAddressSettings = lazy(async () => ({
  default: (await import('../location/repository-address-settings')).RepositoryAddressSettings,
}))
