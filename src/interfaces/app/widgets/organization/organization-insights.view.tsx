import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { organizationVisibility } from './organization-visible-resources.model'
import { useRepositoryList } from '@/interfaces/app/features/repository/repository-public.entry'
import { useProjectList } from '@/interfaces/app/features/project/project-public.entry'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Button } from '@/interfaces/shadcn/components/ui/button'

export function OrganizationInsights({ id, subject }: { id: string; subject: string }) {
  const repositories = useRepositoryList(subject, id)
  const projects = useProjectList(subject, id, { summaryOnly: true })
  if (repositories.isError || projects.isError)
    return (
      <p role="alert">
        {failureText(repositories.error ?? projects.error)}{' '}
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            if (repositories.isError) void repositories.refetch()
            if (projects.isError) void projects.refetch()
          }}
        >
          {m.retry()}
        </Button>
      </p>
    )
  const report = organizationVisibility(repositories.data?.repositories, projects.data?.projects)
  if (!report) return <p role="status">{m.loading_org_statistics()}</p>
  return (
    <section aria-label="Organization Insights">
      <h2>{m.insights_nav()}</h2>
      <dl className="grid grid-cols-2 gap-2">
        <div>
          <dt className="text-sm text-muted-foreground">{m.visible_repositories()}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{report.repositories}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{m.visible_projects()}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{report.projects}</dd>
        </div>
      </dl>
    </section>
  )
}
