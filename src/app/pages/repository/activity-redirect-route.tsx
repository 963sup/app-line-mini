import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/activity')({
  beforeLoad: ({ params, location }) => {
    throw redirect({
      to: '/repositories/$ownerId/$repositoryId/insights/activity',
      params,
      search: location.search,
      hash: location.hash,
      replace: true,
    })
  },
})
