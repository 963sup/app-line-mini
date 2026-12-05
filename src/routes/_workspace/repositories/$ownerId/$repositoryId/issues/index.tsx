import { createFileRoute } from '@tanstack/react-router'
import { IssuePage } from './-issue-page'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/issues/')({
  component: IssuePage,
})
