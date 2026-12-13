import * as m from '@/app/i18n/generated/messages.js'
import { organizationVisibility } from '@/contexts/analytics/contracts/client'
import { useRepositoryList } from '@/app/features/repository'
import { useProjectList } from '@/app/features/project'
import { failureText } from '@/app/feedback/failure-text'

export function OrganizationInsights({ id, subject }: { id: string; subject: string }) {
  const repositories = useRepositoryList(subject, id)
  const projects = useProjectList(subject, id, { summaryOnly: true })
  if (repositories.isError || projects.isError)
    return <p role="alert">{failureText(repositories.error ?? projects.error)}</p>
  const report = organizationVisibility(repositories.data?.repositories, projects.data?.projects)
  if (!report) return <p role="status">{m.loading_org_statistics()}</p>
  return (
    <section aria-label="Organization Insights">
      <h2>{m.insights_nav()}</h2>
      <dl>
        <dt>{m.visible_repositories()}</dt>
        <dd>{report.repositories}</dd>
        <dt>{m.visible_projects()}</dt>
        <dd>{report.projects}</dd>
      </dl>
    </section>
  )
}
