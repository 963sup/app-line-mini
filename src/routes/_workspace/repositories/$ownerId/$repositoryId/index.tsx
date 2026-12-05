import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/')({
  beforeLoad: ({ params, search }) => {
    throw redirect({ to: '/repositories/$ownerId/$repositoryId/issues', params, search, replace: true })
  },
})
