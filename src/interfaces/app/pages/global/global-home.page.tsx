import { RepositoryLink } from '../../layouts/mini-app/mini-app-resource-navigation.view'
import { Link } from '@tanstack/react-router'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ComponentProps, ReactNode } from 'react'
import type { GlobalResource } from '../../../../contexts/governance/contracts/iam-client.api'
import { AssignedIssues } from '../../widgets/resource-list/resource-list-public.entry'
import { TaskPreview } from '../../features/project/task-preview/project-task-preview.entry'
import { ActivityLayout } from '../../layouts/mini-app/mini-app-activity.layout'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

/** Personal work and timeline always follow the signed-in account. */
function HomePage(work: Omit<ComponentProps<typeof PersonalWork>, 'subject'>) {
  const session = useMiniAppContext()
  if (!session) return null
  const { account } = session
  return (
    <ActivityLayout subject={account.id}>
      <header className="grid gap-2">
        <h1>{m.home()}</h1>
        <p className="text-muted-foreground">{m.welcome_back({ name: account.displayName })}</p>
      </header>
      <PersonalWork key={account.id} subject={account.id} {...work} />
    </ActivityLayout>
  )
}

function PersonalWork({
  subject,
  renderHit,
  issuesLink,
  tasksLink,
}: {
  subject: string
  renderHit: (hit: GlobalResource) => ReactNode
  issuesLink: ReactNode
  tasksLink: ReactNode
}) {
  return (
    <div className="grid min-w-0 gap-4">
      <section className="ui-panel-spacious grid gap-3 min-w-0" aria-label={m.assigned_to_me()}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{m.assigned_to_me()}</h2>
          {issuesLink}
        </div>
        <AssignedIssues subject={subject} renderHit={renderHit} />
      </section>
      <section className="ui-panel-spacious grid gap-3 min-w-0" aria-label={m.personal_tasks()}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{m.personal_tasks()}</h2>
          {tasksLink}
        </div>
        <TaskPreview subject={subject} />
      </section>
    </div>
  )
}

export default function HomePageContent({
  workspace,
  team,
}: {
  workspace?: string
  team?: string
}) {
  return (
    <HomePage
      renderHit={(hit) =>
        hit.kind === 'issue' ? (
          <RepositoryLink section="issues" params={hit}>
            {hit.title}
          </RepositoryLink>
        ) : null
      }
      issuesLink={
        <Link
          className="text-sm underline"
          to="/browse/$section"
          params={{ section: 'issues' }}
          search={{ workspace, team, assigned: true, state: 'open' }}
        >
          {m.view_all()}
        </Link>
      }
      tasksLink={
        <Link className="text-sm underline" to="/tasks">
          {m.view_all()}
        </Link>
      }
    />
  )
}
