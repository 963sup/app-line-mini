import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useRepositoryList } from '@/interfaces/app/features/repository/repository-public.entry'
import { useProjectList } from '@/interfaces/app/features/project/project-public.entry'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'

export function OrganizationInsights({ id, subject }: { id: string; subject: string }) {
  const repositories = useRepositoryList(subject, id)
  const projects = useProjectList(subject, id, { summaryOnly: true })
  if (repositories.isError || projects.isError)
    return (
      <ReadFailure
        message={failureText(repositories.error ?? projects.error)}
        onRetry={() => {
          if (repositories.isError) void repositories.refetch()
          if (projects.isError) void projects.refetch()
        }}
      />
    )
  const repositoryRows = repositories.data?.repositories
  const projectRows = projects.data?.projects
  if (!repositoryRows || !projectRows) return <p role="status">{m.loading_org_statistics()}</p>
  return (
    <section aria-label="Organization Insights">
      <h2>{m.insights_nav()}</h2>
      <dl className="grid grid-cols-2 gap-2">
        <div>
          <dt className="text-sm text-muted-foreground">{m.visible_repositories()}</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {new Set(repositoryRows.map((row) => row.id)).size}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{m.visible_projects()}</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {new Set(projectRows.map((row) => row.id)).size}
          </dd>
        </div>
      </dl>
    </section>
  )
}
