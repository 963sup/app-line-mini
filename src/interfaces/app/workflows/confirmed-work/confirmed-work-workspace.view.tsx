import { refreshFamilies } from '../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { ProjectWorkSources } from '../project/project-public.entry'
import {
  RepositoryCalendarSources,
  RepositoryDiscussionAnnouncements,
  RepositorySourceScope,
} from '../repository/repository-public.entry'
import { useQueryClient } from '@tanstack/react-query'
import type { ComponentProps, ReactNode } from 'react'
import { ConversationTools } from '../../features/conversation/conversation-public.entry'
import { conversationToolsKey } from '../../features/conversation/conversation-query-keys.model'
import { RepositoryEvidencePicker } from '../../features/resource/file/resource-file.entry'
import type {
  RepositorySourceAccess,
  RepositorySourceTarget,
} from '../repository/repository-public.entry'
import { TaskList } from '../../features/project/task/project-task.entry'
import { RepositoryAnnouncements } from '../../features/content/announcement/content-announcement.entry'
import { RepositoryExpenseClaims } from '../../features/finance/expense-claim/finance-expense-claim.entry'
import { repositoryExpenseClaimsKey } from '../../features/finance/finance-query-keys.model'
import { repositoryAnnouncementsKey } from '../../features/content/content-query-keys.model'
import { projectTaskListKey } from '../../features/project/project-query-keys.model'

type View = ComponentProps<typeof ConversationTools>['view']
type RepositorySource = {
  label: string
  render: (scope: RepositorySourceTarget, access: RepositorySourceAccess) => ReactNode
}

/** Composes confirmed conversation work with its source operations; finance review stays separate. */
export function ConfirmedWorkWorkspace({
  subject,
  view,
  owners,
  defaultOwner,
  repositoryScope,
}: Pick<ComponentProps<typeof ConversationTools>, 'view' | 'subject'> & {
  owners: ReadonlyArray<{ id: string; name: string }>
  defaultOwner: string
  repositoryScope?: { ownerId: string; repositoryId: string }
}) {
  const client = useQueryClient()
  const onChanged = () => refreshFamilies(client, [conversationToolsKey(subject)])
  const renderEvidencePicker = (repositoryId: string) => (
    <RepositoryEvidencePicker scope={{ subject, repositoryId }} />
  )
  const sources: Partial<Record<View, RepositorySource>> = {
    tasks: {
      label: m.standalone_tasks_tool(),
      render: (scope) => <TaskList scope={scope} onChanged={onChanged} />,
    },
    calendar: {
      label: m.repository_calendar_tool(),
      render: (scope, access) => <RepositoryCalendarSources scope={scope} access={access} />,
    },
    announcements: {
      label: m.announcements(),
      render: (scope) => (
        <>
          <RepositoryDiscussionAnnouncements scope={scope} />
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
  const source = sources[view]
  return (
    <ConversationTools
      view={view}
      subject={subject}
      onChanged={() =>
        refreshFamilies(client, [
          projectTaskListKey(subject),
          repositoryAnnouncementsKey(subject),
          repositoryExpenseClaimsKey(subject),
        ])
      }
      renderEvidencePicker={view === 'expenses' ? renderEvidencePicker : undefined}
    >
      {(view === 'tasks' || view === 'calendar') && (
        <ProjectWorkSources
          key={'project-source:' + view + ':' + subject}
          subject={subject}
          owners={owners}
          defaultOwner={defaultOwner}
          view={view}
        />
      )}
      {/* Resolve the initial owner against the loaded directory before mounting the selector. */}
      {source && owners.length > 0 && (
        <RepositorySourceScope
          key={JSON.stringify([subject, view, repositoryScope ?? defaultOwner])}
          subject={subject}
          label={source.label}
          owners={owners}
          defaultOwner={repositoryScope?.ownerId ?? defaultOwner}
          defaultRepository={repositoryScope?.repositoryId}
          render={source.render}
        />
      )}
    </ConversationTools>
  )
}
