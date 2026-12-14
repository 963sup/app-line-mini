import { createFileRoute } from '@tanstack/react-router'
import { RepositoryMilestonesPage } from '../../../../../../pages/repository/milestones-page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/milestones')({
  component: RepositoryMilestonesPage,
})
