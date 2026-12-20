import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/insights/')({
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/repositories/$ownerId/$repositoryId/pulse', params, replace: true })
  },
})
