import { createFileRoute } from '@tanstack/react-router'
import * as m from '@/interfaces/app/i18n/generated/messages.js'

function ProjectInsightsPage() {
  return (
    <section>
      <h2>{m.insights_nav()}</h2>
      <p>{m.project_charts_unavailable()}</p>
    </section>
  )
}

export const Route = createFileRoute('/_mini-app/projects/$ownerId/$projectNumber/insights')({
  component: ProjectInsightsPage,
})
