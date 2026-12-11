import { createFileRoute } from '@tanstack/react-router'
import { RepositoryActivityPage } from '../../../../../../../app/pages/repository/activity-page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/insights/activity',
)({
  component: RepositoryActivityPage,
})
