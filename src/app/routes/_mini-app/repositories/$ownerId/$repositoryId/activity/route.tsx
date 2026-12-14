import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/activity')({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: '/repositories/$ownerId/$repositoryId/insights/activity',
      params,
      replace: true,
    })
  },
})
