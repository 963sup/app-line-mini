import { useQueryClient } from '@tanstack/react-query'
import type { ComponentProps, ReactNode } from 'react'
import { ConversationTools, conversationToolsKey } from '../../features/conversation'
import { RepositoryEvidencePicker } from '../../features/content/file'
import { RepositoryToolScope, type RepositoryToolTarget } from './repository-tool-scope'
import { RepositoryTools, nativeToolsKey } from '../../features/tools/native'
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
  render(scope: RepositoryToolTarget, initial: boolean): ReactNode
}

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
      label: '待辦',
      render: (scope) => (
        <RepositoryTools target={{ ...scope, kind: 'task' }} label="待辦" onChanged={onChanged} />
      ),
    },
    calendar: {
      label: '日期行程',
      render: (scope, initial) => (
        <>
          <Appointments
            scope={scope}
            initialId={initial ? repositoryScope?.appointmentId : undefined}
          />
          <RepositoryCalendarEntries scope={scope} kind="event" onChanged={onChanged} />
        </>
      ),
    },
    reminders: {
      label: '提醒',
      render: (scope) => (
        <RepositoryCalendarEntries scope={scope} kind="reminder" onChanged={onChanged} />
      ),
    },
    announcements: {
      label: '公告',
      render: (scope) => <RepositoryAnnouncements scope={scope} onChanged={onChanged} />,
    },
    expenses: {
      label: '報帳',
      render: (scope) => (
        <RepositoryExpenseClaims
          scope={scope}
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
          client.invalidateQueries({ queryKey: nativeToolsKey(subject) }),
          client.invalidateQueries({ queryKey: repositoryAnnouncementsKey(subject) }),
          client.invalidateQueries({ queryKey: repositoryExpenseClaimsKey(subject) }),
          client.invalidateQueries({ queryKey: repositoryCalendarEntriesKey(subject) }),
        ])
      }}
      renderEvidencePicker={view === 'expenses' ? renderEvidencePicker : undefined}
    >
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
