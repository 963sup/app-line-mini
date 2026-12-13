import * as m from '@/app/i18n/generated/messages.js'
import type { ReactNode, ComponentProps } from 'react'
import type { GlobalResource } from '../../../contexts/explore/contracts/client'
import { AssignedIssues } from '../../features/explore/assigned-issues'
import { TaskPreview } from '../../features/project/task-preview'
import { AppointmentPreview } from '../../features/schedule/appointment-preview'
import { ActivityLayout } from '../../layouts/mini-app/activity-layout'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'
import { failureText } from '@/app/feedback/failure-text'

export function HomePage({
  repositoriesLink,
  projectsLink,
  starsLink,
  toolsLink,
  dailyLinks,
  ...work
}: {
  repositoriesLink: (ownerId: string) => ReactNode
  projectsLink: (ownerId: string) => ReactNode
  starsLink: ReactNode
  toolsLink: ReactNode
  dailyLinks: ReactNode
} & Omit<ComponentProps<typeof PersonalWork>, 'subject'>) {
  const session = useMiniAppContext()
  if (!session) return null
  const { account, directory, selected } = session
  const ownerId = selected?.kind !== 'Enterprise' ? selected?.id : undefined
  return (
    <ActivityLayout subject={account.id}>
      <header className="grid gap-2">
        <h1>{m.home()}</h1>
        <p className="text-muted-foreground">{m.welcome_back({ name: account.displayName })}</p>
      </header>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="ui-panel-spacious grid gap-3 min-w-0">
          <header className="grid gap-1">
            <h2 className="font-semibold">{m.current_workspace()}</h2>
            {selected && <p className="text-sm text-muted-foreground">{selected.name}</p>}
          </header>
          <div className="flex flex-wrap gap-2">
            {directory?.isError ? (
              <p role="alert">{failureText(directory.error)}</p>
            ) : ownerId ? (
              <>
                {repositoriesLink(ownerId)}
                {projectsLink(ownerId)}
              </>
            ) : selected ? (
              <p>{m.select_account_navigation()}</p>
            ) : (
              <p role="status">{m.loading_account()}</p>
            )}
          </div>
        </section>
        <section className="ui-panel-spacious grid gap-3 min-w-0">
          <header className="grid gap-1">
            <h2 className="font-semibold">{m.quick_actions()}</h2>
          </header>
          <div className="flex flex-wrap gap-2">
            {dailyLinks}
            {starsLink}
            {toolsLink}
          </div>
        </section>
      </div>
      <PersonalWork key={account.id} subject={account.id} {...work} />
    </ActivityLayout>
  )
}

function PersonalWork({
  subject,
  renderHit,
  issuesLink,
  tasksLink,
  calendarLink,
}: {
  subject: string
  renderHit: (hit: GlobalResource) => ReactNode
  issuesLink: ReactNode
  tasksLink: ReactNode
  calendarLink: ReactNode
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
      <section
        className="ui-panel-spacious grid gap-3 min-w-0"
        aria-label={m.upcoming_appointments()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{m.upcoming_appointments()}</h2>
          {calendarLink}
        </div>
        <AppointmentPreview subject={subject} />
      </section>
    </div>
  )
}
