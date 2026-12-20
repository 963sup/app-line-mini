import { createFileRoute, redirect } from '@tanstack/react-router'
import { versionSearch } from './repository-version-navigation.view'

/** Existing links remain valid; versioned data now lives on the primary content surface. */
export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/versions',
)({
  validateSearch: versionSearch,
  beforeLoad: ({ params, search, location }) => {
    throw redirect({
      to: '/repositories/$ownerId/$repositoryId/content/documents',
      params,
      search,
      hash: location.hash,
      replace: true,
    })
  },
})
