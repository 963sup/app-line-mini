import * as m from '@/app/i18n/generated/messages.js'
import { ProjectSourceTools } from './project-source-tools'
import {
  RepositoryCalendarSources,
  RepositoryDiscussionAnnouncements,
} from './repository-source-tools'
import { useQueryClient } from '@tanstack/react-query'
import type { ComponentProps, ReactNode } from 'react'
import { ConversationTools, conversationToolsKey } from '../../features/conversation'
import { RepositoryEvidencePicker } from '../../features/content/file'
import {
  RepositoryToolScope,
  type RepositoryToolTarget,
  type RepositoryToolAccess,
} from './repository-tool-scope'
import { projectTaskListKey, TaskList } from '../../features/project/task'
import {
  RepositoryAnnouncements,
  repositoryAnnouncementsKey,
} from '../../features/content/announcement'
import {
  RepositoryExpenseClaims,
  repositoryExpenseClaimsKey,
} from '../../features/finance/expense-claim'
import {
  RepositoryCalendarEntries,
  repositoryCalendarEntriesKey,
} from '../../features/schedule/calendar-entry'
import { Appointments } from '../../features/schedule/appointment'

type View = ComponentProps<typeof ConversationTools>['view']
type RepositoryTool = {
  label: string
  render(scope: RepositoryToolTarget, initial: boolean, access: RepositoryToolAccess): ReactNode
}

/** Composes reporting and other source tools; finance review has a separate workflow. */
export function ToolsWorkspace({
  subject,
  view,
  owners,
  defaultOwner,
  repositoryScope,
}: Pick<ComponentProps<typeof ConversationTools>, 'view' | 'subject'> & {
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
  repositoryScope?: { ownerId: string; repositoryId: string; appointmentId?: string }
}) {
  const client = useQueryClient()
  const onChanged = () => client.invalidateQueries({ queryKey: conversationToolsKey(subject) })
  const renderEvidencePicker = (repositoryId: string) => (
    <RepositoryEvidencePicker scope={{ subject, repositoryId }} />
  )
  const tools: Partial<Record<View, RepositoryTool>> = {
    tasks: {
      label: m.standalone_tasks_tool(),
      render: (scope) => <TaskList scope={scope} onChanged={onChanged} />,
    },
    calendar: {
      label: m.repository_calendar_tool(),
      render: (scope, initial, access) => (
        <>
          <RepositoryCalendarSources scope={scope} access={access} />
          <h3>{m.standalone_calendar_tool()}</h3>
          <Appointments
            scope={scope}
            initialId={initial ? repositoryScope?.appointmentId : undefined}
          />
          <RepositoryCalendarEntries scope={scope} kind="event" onChanged={onChanged} />
        </>
      ),
    },
    reminders: {
      label: m.standalone_reminders_tool(),
      render: (scope) => (
        <RepositoryCalendarEntries scope={scope} kind="reminder" onChanged={onChanged} />
      ),
    },
    announcements: {
      label: m.announcements(),
      render: (scope, _initial, access) => (
        <>
          <RepositoryDiscussionAnnouncements scope={scope} access={access} />
          <section aria-label={m.standalone_announcements_tool()} className="grid gap-2">
            <h3>{m.standalone_announcements_tool()}</h3>
            <RepositoryAnnouncements scope={scope} onChanged={onChanged} />
          </section>
        </>
      ),
    },
    expenses: {
      label: '費用申請',
      render: (scope) => (
        <RepositoryExpenseClaims
          scope={scope}
          mode="application"
          evidencePicker={renderEvidencePicker(scope.repositoryId)}
          onChanged={onChanged}
        />
      ),
    },
  }
  const tool = tools[view]
  return (
    <ConversationTools
      view={view}
      subject={subject}
      onChanged={async () => {
        await Promise.all([
          client.invalidateQueries({ queryKey: projectTaskListKey(subject) }),
          client.invalidateQueries({ queryKey: repositoryAnnouncementsKey(subject) }),
          client.invalidateQueries({ queryKey: repositoryExpenseClaimsKey(subject) }),
          client.invalidateQueries({ queryKey: repositoryCalendarEntriesKey(subject) }),
        ])
      }}
      renderEvidencePicker={view === 'expenses' ? renderEvidencePicker : undefined}
    >
      {(view === 'tasks' || view === 'calendar') && (
        <ProjectSourceTools
          key={'project-source:' + view + ':' + subject}
          subject={subject}
          owners={owners}
          defaultOwner={defaultOwner}
          view={view}
        />
      )}
      {tool && (
        <RepositoryToolScope
          key={JSON.stringify([subject, view, repositoryScope ?? defaultOwner])}
          subject={subject}
          label={tool.label}
          owners={owners}
          defaultOwner={repositoryScope?.ownerId ?? defaultOwner}
          defaultRepository={repositoryScope?.repositoryId}
          render={tool.render}
        />
      )}
    </ConversationTools>
  )
}
