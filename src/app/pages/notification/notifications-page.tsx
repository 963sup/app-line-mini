import { ConversationReviews } from '../../features/conversation'
import type { ComponentProps } from 'react'
import type { NotificationFilters } from '../../../contexts/notification/contracts/client'
import { AccessInvitations, CollaboratorInvitation } from '../../features/iam'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import { NotificationCenter } from '../../features/notification'

export function NotificationsPage({
  filters,
  token,
  renderRepository,
  renderFilter,
  renderAcceptedTarget,
  renderSource,
  onPage,
  onFilters,
  renderWatched,
  lineSettings,
}: {
  filters: NotificationFilters
  token: string | null
  renderRepository: ComponentProps<typeof CollaboratorInvitation>['renderRepository']
  renderFilter: NonNullable<ComponentProps<typeof NotificationCenter>['renderFilter']>
  renderAcceptedTarget: ComponentProps<typeof AccessInvitations>['renderAcceptedTarget']
  renderSource: ComponentProps<typeof NotificationCenter>['renderSource']
  onPage: ComponentProps<typeof NotificationCenter>['onPage']
  onFilters: ComponentProps<typeof NotificationCenter>['onFilters']
  renderWatched: ComponentProps<typeof NotificationCenter>['renderWatched']
  lineSettings: ComponentProps<typeof NotificationCenter>['lineSettings']
}) {
  const session = useMiniAppContext()
  if (token !== null && !/^[0-9a-f]{64}$/.test(token)) return <p>邀請連結無效。</p>
  if (!session) return token ? <p>請先登入以查看協作者邀請。</p> : null
  if (token)
    return (
      <CollaboratorInvitation
        key={session.account.id + token}
        renderRepository={renderRepository}
        token={token}
        subject={session.account.id}
      />
    )
  const { account } = session
  return (
    <>
      <header className="grid gap-2">
        <h1>Notifications</h1>
        <p className="text-muted-foreground">處理需要你注意的通知、邀請與審核。</p>
      </header>
      <NotificationCenter
        key={account.id}
        subject={account.id}
        filters={filters}
        onFilters={onFilters}
        onPage={onPage}
        renderFilter={renderFilter}
        renderSource={renderSource}
        renderWatched={renderWatched}
        lineSettings={lineSettings}
        invitations={
          <>
            {!filters.view && <ConversationReviews subject={account.id} />}
            <AccessInvitations renderAcceptedTarget={renderAcceptedTarget} subject={account.id} />
          </>
        }
      />
    </>
  )
}
