import { lazy } from 'react'

export { exploreScope } from './query-keys'
export { BrowseResources } from './browse/browse-resources'
export const ResourceSearch = lazy(async () => ({
  default: (await import('./search/search-resources')).ResourceSearch,
}))
export { GlobalResources } from './all/global-resources'
export { SavedResourceViews } from './all/saved-resource-views'
