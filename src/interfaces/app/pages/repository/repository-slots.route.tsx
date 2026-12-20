import { createFileRoute, redirect } from '@tanstack/react-router'
import { versionSearch } from './version-control/repository-version-navigation.view'

/** Preserve existing deep links, including the selected branch. */
export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/slots',
)({
  validateSearch: versionSearch,
  beforeLoad: ({ params, search }) => {
    throw redirect({
      to: '/repositories/$ownerId/$repositoryId/content/files',
      params,
      search,
      replace: true,
    })
  },
})
