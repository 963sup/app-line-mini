import { lazy, Suspense, type ComponentProps } from 'react'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

const ToolsWorkspace = lazy(() =>
  import('../../workflows/tools').then(({ ToolsWorkspace }) => ({ default: ToolsWorkspace })),
)

export function ConversationToolsPage({
  view,
  repositoryScope,
}: Pick<ComponentProps<typeof ToolsWorkspace>, 'view' | 'repositoryScope'>) {
  const session = useMiniAppContext()
  if (!session) return <p>請先登入。</p>
  const subject = session.account.id
  return (
    <Suspense fallback={<p role="status">載入業務操作…</p>}>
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
