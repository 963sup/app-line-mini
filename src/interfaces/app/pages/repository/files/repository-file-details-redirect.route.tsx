import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/files/$fileId',
)({
  beforeLoad: ({ params, search, location }) => {
    throw redirect({
      to: '/repositories/$ownerId/$repositoryId/content/files/$fileId',
      params,
      search,
      hash: location.hash || undefined,
      replace: true,
    })
  },
})
