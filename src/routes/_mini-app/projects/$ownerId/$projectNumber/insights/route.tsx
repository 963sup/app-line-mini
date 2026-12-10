import { createFileRoute } from '@tanstack/react-router'
import { ProjectInsightsPage } from '../../../../../../app/pages/project/project-insights-page'

export const Route = createFileRoute('/_mini-app/projects/$ownerId/$projectNumber/insights')({
  component: ProjectInsightsPage,
})
