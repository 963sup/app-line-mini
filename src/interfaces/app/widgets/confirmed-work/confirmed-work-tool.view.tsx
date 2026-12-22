import { SourceReminderList } from '../../features/account/reminder/account-reminder.entry'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense, lazy } from 'react'
import type { ComponentProps } from 'react'

const ConfirmedWorkWorkspace = lazy(() =>
  import('../../workflows/confirmed-work/confirmed-work-public.entry').then(
    ({ ConfirmedWorkWorkspace: ConfirmedWorkWorkspaceComponent }) => ({
      default: ConfirmedWorkWorkspaceComponent,
    }),
  ),
)
const TaskList = lazy(() =>
  import('../../features/project/task/project-task.entry').then(
    ({ TaskList: TaskListComponent }) => ({
      default: TaskListComponent,
    }),
  ),
)
const AnnouncementInbox = lazy(() =>
  import('../../features/content/announcement/content-announcement.entry').then(
    ({ AnnouncementInbox: AnnouncementInboxComponent }) => ({
      default: AnnouncementInboxComponent,
    }),
  ),
)
const UserExpenses = lazy(() =>
  import('../../features/finance/expense-claim/finance-expense-claim.entry').then(
    ({ UserExpenses: UserExpensesComponent }) => ({
      default: UserExpensesComponent,
    }),
  ),
)

/** Composes source features for the selected tool, including finance applications. */
export function ConfirmedWorkTool({
  scope,
  view,
  repositoryScope,
  renderReminderSource,
}: Pick<ComponentProps<typeof ConfirmedWorkWorkspace>, 'view' | 'repositoryScope'> & {
  scope: Readonly<{
    subject: string
    owners: ReadonlyArray<{ id: string; name: string }>
    selectedOwnerId?: string
  }> | null
  renderReminderSource?: ComponentProps<typeof SourceReminderList>['renderSource']
}) {
  if (!scope) return <p>{m.sign_in_required()}</p>
  const { subject, owners, selectedOwnerId } = scope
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
      <ConfirmedWorkWorkspace
        key={subject}
        view={view}
        subject={subject}
        owners={owners}
        defaultOwner={selectedOwnerId ?? subject}
        repositoryScope={repositoryScope}
      />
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
