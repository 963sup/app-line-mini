import { lazy, Suspense, type ComponentProps } from 'react'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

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
}: Pick<ComponentProps<typeof ToolsWorkspace>, 'view' | 'repositoryScope'>) {
  const session = useMiniAppContext()
  if (!session) return <p>請先登入。</p>
  const subject = session.account.id
  return (
    <Suspense fallback={<p role="status">載入業務操作…</p>}>
      {view === 'calendar' && !repositoryScope && (
        <Appointments key={'appointments:' + subject} scope={{ ownerId: subject, subject }} />
      )}
      {view === 'tasks' && (
        <section aria-label="個人待辦" className="ui-panel grid gap-3">
          <h2>個人待辦</h2>
          <TaskList key={subject} scope={{ ownerId: subject, subject }} />
        </section>
      )}
      {view === 'announcements' && (
        <AnnouncementInbox key={'announcements:' + subject} subject={subject} />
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
    </Suspense>
  )
}
