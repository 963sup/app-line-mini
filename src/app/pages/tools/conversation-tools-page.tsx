import { SourceReminderList } from '../../features/notification'
import * as m from '@/app/i18n/generated/messages.js'
import { lazy, Suspense, type ComponentProps } from 'react'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'

const ToolsWorkspace = lazy(() =>
  import('../../workflows/tools').then(({ ToolsWorkspace }) => ({ default: ToolsWorkspace })),
)
const Appointments = lazy(() =>
  import('../../features/schedule/appointment').then(({ Appointments }) => ({
    default: Appointments,
  })),
)
const TaskList = lazy(() =>
  import('../../features/project/task').then(({ TaskList }) => ({
    default: TaskList,
  })),
)
const AnnouncementInbox = lazy(() =>
  import('../../features/content/announcement').then(({ AnnouncementInbox }) => ({
    default: AnnouncementInbox,
  })),
)
const UserExpenses = lazy(() =>
  import('../../features/finance/expense-claim').then(({ UserExpenses }) => ({
    default: UserExpenses,
  })),
)

/** Composes source features for the selected tool, including finance applications. */
export function ConversationToolsPage({
  view,
  repositoryScope,
  renderReminderSource,
}: Pick<ComponentProps<typeof ToolsWorkspace>, 'view' | 'repositoryScope'> & {
  renderReminderSource?: ComponentProps<typeof SourceReminderList>['renderSource']
}) {
  const session = useMiniAppContext()
  if (!session) return <p>{m.sign_in_required()}</p>
  const subject = session.account.id
  return (
    <Suspense fallback={<p role="status">{m.loading_business_operations()}</p>}>
      {view === 'reminders' && (
        <SourceReminderList
          key={'source-reminders:' + subject}
          subject={subject}
          renderSource={renderReminderSource ?? ((row) => row.source.title)}
        />
      )}
      {view === 'expenses' && (
        <UserExpenses key={'expenses:' + subject} subject={subject} mode="application" />
      )}
      <ToolsWorkspace
        key={subject}
        view={view}
        subject={subject}
        owners={session.resourceOwners}
        defaultOwner={session.selected?.id ?? subject}
        repositoryScope={repositoryScope}
      />
      {view === 'calendar' && !repositoryScope && (
        <Appointments key={'appointments:' + subject} scope={{ ownerId: subject, subject }} />
      )}
      {view === 'tasks' && (
        <section aria-label={m.personal_tasks()} className="ui-panel grid gap-3">
          <h2>{m.standalone_personal_tasks_tool()}</h2>
          <p>{m.standalone_tasks_explanation()}</p>
          <TaskList key={subject} scope={{ ownerId: subject, subject }} />
        </section>
      )}
      {view === 'announcements' && (
        <section aria-label={m.standalone_announcements_tool()} className="grid gap-2">
          <h2>{m.standalone_announcements_tool()}</h2>
          <AnnouncementInbox key={'announcements:' + subject} subject={subject} />
        </section>
      )}
    </Suspense>
  )
}
