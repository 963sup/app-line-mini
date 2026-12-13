import * as m from '@/app/i18n/generated/messages.js'
export function ProjectInsightsPage() {
  return (
    <section>
      <h2>{m.insights_nav()}</h2>
      <p>{m.project_charts_unavailable()}</p>
    </section>
  )
}
