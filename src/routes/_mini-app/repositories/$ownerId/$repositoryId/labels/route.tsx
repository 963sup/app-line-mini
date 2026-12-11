import { createFileRoute } from '@tanstack/react-router'
import { RepositoryLabelsPage } from '../../../../../../app/pages/repository/labels-page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/labels')({
  component: RepositoryLabelsPage,
})
