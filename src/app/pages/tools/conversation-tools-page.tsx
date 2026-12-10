import type { ComponentProps } from 'react'
import { ConversationTools } from '../../features/interaction'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

export function ConversationToolsPage({
  view,
}: Pick<ComponentProps<typeof ConversationTools>, 'view'>) {
  const session = useMiniAppContext()
  return session ? (
    <ConversationTools view={view} subject={session.account.id} />
  ) : (
    <p>請先登入。</p>
  )
}
