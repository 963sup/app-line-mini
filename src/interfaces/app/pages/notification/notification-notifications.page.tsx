import { CheckoutUpdates } from '../resource/financial/resource-checkout-updates-content.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { ConversationReviews } from '../../features/conversation/conversation-public.entry'
import type { ComponentProps } from 'react'
import type { NotificationFilters } from '../../../../contexts/collaboration/contracts/repository-client.api'
import { AccessInvitations, RepositorySummaryInvitation } from '../../features/iam/iam-public.entry'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'
import { NotificationCenter } from '../../features/repository/inbox/repository-inbox.entry'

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
  renderRepository: ComponentProps<typeof RepositorySummaryInvitation>['renderRepository']
  renderFilter: NonNullable<ComponentProps<typeof NotificationCenter>['renderFilter']>
  renderAcceptedTarget: ComponentProps<typeof AccessInvitations>['renderAcceptedTarget']
  renderSource: ComponentProps<typeof NotificationCenter>['renderSource']
  onPage: ComponentProps<typeof NotificationCenter>['onPage']
  onFilters: ComponentProps<typeof NotificationCenter>['onFilters']
  renderWatched: ComponentProps<typeof NotificationCenter>['renderWatched']
  lineSettings: ComponentProps<typeof NotificationCenter>['lineSettings']
}) {
  const session = useMiniAppContext()
  if (token !== null && !/^[0-9a-f]{64}$/.test(token)) return <p>{m.invalid_invitation_link()}</p>
  if (!session) return token ? <p>{m.sign_in_invitation()}</p> : null
  if (token)
    return (
      <RepositorySummaryInvitation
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
        <h1>{m.notifications()}</h1>
        <p className="text-muted-foreground">{m.notification_description()}</p>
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
          <AccessInvitations renderAcceptedTarget={renderAcceptedTarget} subject={account.id} />
        }
        pendingInvitations={
          <AccessInvitations
            renderAcceptedTarget={renderAcceptedTarget}
            subject={account.id}
            pendingOnly
          />
        }
        reviews={
          <>
            <ConversationReviews subject={account.id} />
            {!filters.term && !filters.repository && !filters.cursor && !filters.unread && (
              <CheckoutUpdates subject={account.id} />
            )}
          </>
        }
      />
    </>
  )
}
