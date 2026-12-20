import { lazy } from 'react'

export const ResourceSearch = lazy(async () => ({
  default: (await import('./resource-search-search-resources.view')).ResourceSearch,
}))
export const QuickSearch = lazy(async () => ({
  default: (await import('./resource-search-quick-search.view')).QuickSearch,
}))
