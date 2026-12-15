import { lazy } from 'react'

export const ResourceSearch = lazy(async () => ({
  default: (await import('./search-resources')).ResourceSearch,
}))
export const QuickSearch = lazy(async () => ({
  default: (await import('./quick-search')).QuickSearch,
}))
