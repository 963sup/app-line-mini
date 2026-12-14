import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/content/')({
  beforeLoad: ({ params, search }) => {
    throw redirect({
      to: '/repositories/$ownerId/$repositoryId/content/files',
      params,
      search,
      replace: true,
    })
  },
})
