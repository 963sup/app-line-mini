import { useQueryClient } from '@tanstack/react-query'
import { RepositoryEvidencePicker } from '../../features/content/file'
import { conversationToolsKey } from '../../features/conversation'
import { NativeTools } from './native-tools'

export function RepositoryBusinessOperations({
  subject,
  owners,
  defaultOwner,
  kind,
}: {
  subject: string
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
  kind: 'event' | 'reminder' | 'announcement' | 'expense'
}) {
  const client = useQueryClient()
  return (
    <NativeTools
      key={JSON.stringify([subject, kind, defaultOwner])}
      subject={subject}
      kind={kind}
      owners={owners}
      defaultOwner={defaultOwner}
      onChanged={() => client.invalidateQueries({ queryKey: conversationToolsKey(subject) })}
      renderEvidencePicker={(repositoryId) => (
        <RepositoryEvidencePicker scope={{ subject, repositoryId }} />
      )}
    />
  )
}
