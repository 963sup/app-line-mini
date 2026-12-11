import { useQueryClient } from '@tanstack/react-query'
import type { ComponentProps } from 'react'
import { ConversationTools, conversationToolsKey } from '../../features/conversation'
import { RepositoryEvidencePicker } from '../../features/content/file'
import { NativeTools } from './native-tools'
import { nativeToolsKey } from '../../features/tools/native'
import { repositoryAnnouncementsKey } from '../../features/content/announcement'
import { repositoryExpenseClaimsKey } from '../../features/finance/expense-claim'
import { repositoryCalendarEntriesKey } from '../../features/schedule/calendar-entry'

const nativeKinds = {
  tasks: 'task',
  calendar: 'event',
  reminders: 'reminder',
  announcements: 'announcement',
  expenses: 'expense',
} as const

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
  const kind = view in nativeKinds ? nativeKinds[view as keyof typeof nativeKinds] : undefined
  const renderEvidencePicker = (repositoryId: string) => (
    <RepositoryEvidencePicker scope={{ subject, repositoryId }} />
  )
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
      {kind && (
        <NativeTools
          key={JSON.stringify([subject, kind, repositoryScope ?? defaultOwner])}
          subject={subject}
          kind={kind}
          owners={owners}
          defaultOwner={repositoryScope?.ownerId ?? defaultOwner}
          defaultRepository={repositoryScope?.repositoryId}
          appointmentId={repositoryScope?.appointmentId}
          onChanged={() => client.invalidateQueries({ queryKey: conversationToolsKey(subject) })}
          renderEvidencePicker={renderEvidencePicker}
        />
      )}
    </ConversationTools>
  )
}
