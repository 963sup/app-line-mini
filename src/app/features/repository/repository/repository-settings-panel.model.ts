import { lazy } from 'react'

export const RepositoryAdvancedSettings = lazy(async () => ({
  default: (await import('./repository-settings.view')).RepositoryAdvancedSettings,
}))
export const RepositoryGeneral = lazy(async () => ({
  default: (await import('./repository-settings.view')).RepositoryGeneral,
}))
export const RepositoryVisibility = lazy(async () => ({
  default: (await import('./repository-settings.view')).RepositoryVisibility,
}))
export const NamedAccess = lazy(async () => ({
  default: (await import('../access/repository-named-access.view')).NamedAccess,
}))
export const RepositoryAddressSettings = lazy(async () => ({
  default: (await import('../location/repository-address-settings.view')).RepositoryAddressSettings,
}))
