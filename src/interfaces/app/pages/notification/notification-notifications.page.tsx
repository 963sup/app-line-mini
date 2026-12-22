import { CheckoutUpdates } from '../../widgets/checkout-updates/checkout-updates-public.entry'
import { renderCheckoutSource } from '../../layouts/repository/repository-navigation-entry.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { ConversationReviews } from '../../features/conversation/conversation-public.entry'
import type { ComponentProps } from 'react'
import { AccessInvitations, RepositorySummaryInvitation } from '../../features/iam/iam-public.entry'
import { useRefreshWatchContributors } from '../../workflows/repository-changes/repository-changes-public.entry'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'
import { NotificationCenter } from '../../features/notification/notification-inbox.entry'

import { Link, getRouteApi, useLocation } from '@tanstack/react-router'
import type { InboxView } from '../../../../contexts/communication/contracts/notification-client.api'
import { RepositoryLink } from '../../layouts/mini-app/mini-app-resource-navigation.view'

const notificationRoute = getRouteApi('/_mini-app/notifications')

export function NotificationsPage() {
  const filters = notificationRoute.useSearch()
  const navigate = notificationRoute.useNavigate()
  const hash = useLocation({ select: (location) => location.hash })
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('invite')
  const renderFilter = (view: InboxView, unread: boolean, label: string, current: boolean) => (
    <Link
      from="/notifications"
      to="/notifications"
      search={(previous) => ({
        ...previous,
        cursor: undefined,
        panel: undefined,
        view: view === 'saved' || view === 'done' ? view : undefined,
        unread: unread || undefined,
      })}
      activeOptions={{ exact: true, explicitUndefined: true }}
      aria-current={current ? 'page' : undefined}
    >
      {label}
    </Link>
  )

  const renderAcceptedTarget: ComponentProps<typeof AccessInvitations>['renderAcceptedTarget'] = (
    ownerId,
    repositoryId,
  ) =>
    repositoryId ? (
      <RepositoryLink params={{ ownerId, repositoryId }}>{m.open_repo_en()}</RepositoryLink>
    ) : ownerId.startsWith('organization:') ? (
      <Link
        to="/organizations/$organizationId"
        params={{ organizationId: ownerId }}
        search={{ workspace: ownerId }}
      >
        {m.open_organization()}
      </Link>
    ) : (
      <Link
        to="/enterprises/$enterpriseId"
        params={{ enterpriseId: ownerId }}
        search={{ workspace: ownerId }}
      >
        {m.open_enterprise()}
      </Link>
    )

  const session = useMiniAppContext()
  const refreshContributors = useRefreshWatchContributors(session?.account.id ?? '')
  if (token !== null && !/^[0-9a-f]{64}$/.test(token)) return <p>{m.invalid_invitation_link()}</p>
  if (!session) return token ? <p>{m.sign_in_invitation()}</p> : null
  if (token)
    return (
      <RepositorySummaryInvitation
        key={session.account.id + token}
        renderRepository={(ownerId, repositoryId) => (
          <RepositoryLink params={{ ownerId, repositoryId }}>{m.open_repository()}</RepositoryLink>
        )}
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
        onFilters={(patch) =>
          void navigate({ search: (previous) => ({ ...previous, ...patch, cursor: undefined }) })
        }
        onPage={(cursor, sort) =>
          void navigate({ search: (previous) => ({ ...previous, cursor, sort }) })
        }
        renderFilter={renderFilter}
        renderSource={(notice) =>
          notice.resourceKind === 'discussion' ? (
            <RepositoryLink section="discussions" params={notice}>
              Discussion #{notice.number} {notice.title}
            </RepositoryLink>
          ) : notice.resourceKind === 'pull' ? (
            <RepositoryLink section="pulls" params={notice}>
              PR #{notice.number} {notice.title}
            </RepositoryLink>
          ) : (
            <RepositoryLink section="issues" params={notice}>
              #{notice.number} {notice.title}
            </RepositoryLink>
          )
        }
        renderWatched={(repository) => (
          <RepositoryLink params={repository}>{repository.repositoryName}</RepositoryLink>
        )}
        refreshContributors={refreshContributors}
        lineSettings={
          <Link to="/profile" search={{ tab: 'settings' }}>
            {m.open_personal_settings()}
          </Link>
        }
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
              <CheckoutUpdates subject={account.id} renderSource={renderCheckoutSource} />
            )}
          </>
        }
      />
    </>
  )
}
