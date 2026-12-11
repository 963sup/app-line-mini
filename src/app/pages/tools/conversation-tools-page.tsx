import { lazy, Suspense, type ComponentProps } from 'react'
import { ConversationTools } from '../../features/conversation'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

const RepositoryEvidencePicker = lazy(() =>
  import('../../features/repository').then(({ RepositoryEvidencePicker }) => ({
    default: RepositoryEvidencePicker,
  })),
)

export function ConversationToolsPage({
  view,
}: Pick<ComponentProps<typeof ConversationTools>, 'view'>) {
  const session = useMiniAppContext()
  return session ? (
    <ConversationTools
      key={session.account.id}
      view={view}
      subject={session.account.id}
      renderEvidencePicker={
        view === 'expenses'
          ? (repositoryId) => (
              <Suspense fallback={<p role="status">載入收據檔案…</p>}>
                <RepositoryEvidencePicker scope={{ subject: session.account.id, repositoryId }} />
              </Suspense>
            )
          : undefined
      }
    />
  ) : (
    <p>請先登入。</p>
  )
}
