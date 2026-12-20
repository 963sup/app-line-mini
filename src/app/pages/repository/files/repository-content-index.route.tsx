import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/content/')({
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
