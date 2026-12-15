import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/files/')({
  beforeLoad: ({ params, search, location }) => {
    throw redirect({
      to: '/repositories/$ownerId/$repositoryId/content/files',
      params,
      search,
      hash: location.hash || undefined,
      replace: true,
    })
  },
})
