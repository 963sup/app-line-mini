import { useQueryClient } from '@tanstack/react-query'
import type { ComponentProps } from 'react'
import { ConversationTools } from '../../features/conversation'
import { RepositoryEvidencePicker } from '../../features/repository'
import { NativeTools } from './native-tools'
import { nativeToolsKey } from './query-keys'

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
  repositoryScope?: { ownerId: string; repositoryId: string }
}) {
  const client = useQueryClient()
  const kind = view in nativeKinds ? nativeKinds[view as keyof typeof nativeKinds] : undefined
  return (
    <ConversationTools
      view={view}
      subject={subject}
      onChanged={() => client.invalidateQueries({ queryKey: nativeToolsKey(subject) })}
      renderEvidencePicker={
        view === 'expenses'
          ? (repositoryId) => <RepositoryEvidencePicker scope={{ subject, repositoryId }} />
          : undefined
      }
    >
      {kind && (
        <NativeTools
          key={JSON.stringify([kind, repositoryScope ?? defaultOwner])}
          subject={subject}
          kind={kind}
          owners={owners}
          defaultOwner={repositoryScope?.ownerId ?? defaultOwner}
          defaultRepository={repositoryScope?.repositoryId}
        />
      )}
    </ConversationTools>
  )
}
