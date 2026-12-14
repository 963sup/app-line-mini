import * as m from '@/app/i18n/generated/messages.js'
import { lazy } from 'react'
import { isInboxCursor } from '../../../../contexts/notification/contracts/client'
import type {
  NotificationFilters,
  InboxView,
} from '../../../../contexts/notification/contracts/client'
import { createFileRoute, Link, useLocation } from '@tanstack/react-router'

const NotificationsPage = lazy(async () => ({
  default: (await import('../../../pages/notification/notifications-page')).NotificationsPage,
}))

export const Route = createFileRoute('/_mini-app/notifications')({
  validateSearch: (raw): NotificationFilters => ({
    cursor: isInboxCursor(raw.cursor) ? raw.cursor : undefined,
    term:
      typeof raw.term === 'string' && raw.term.trim().length <= 128
        ? raw.term.trim() || undefined
        : undefined,
    sort: raw.sort === 'oldest' || raw.sort === 'newest' ? raw.sort : undefined,
    group: raw.group === 'date' || raw.group === 'repository' ? raw.group : undefined,
    panel:
      raw.panel === 'watching' ||
      raw.panel === 'subscriptions' ||
      raw.panel === 'settings' ||
      raw.panel === 'invitations'
        ? raw.panel
        : undefined,
    view: raw.view === 'saved' || raw.view === 'done' ? raw.view : undefined,
    unread:
      raw.view !== 'saved' && raw.view !== 'done' && (raw.unread === true || raw.unread === 'true')
        ? true
        : undefined,
    repository:
      typeof raw.repository === 'string' && raw.repository.length <= 512 && raw.repository
        ? raw.repository
        : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  const filters = Route.useSearch()
  const navigate = Route.useNavigate()
  const hash = useLocation({ select: (location) => location.hash })
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('invite')
  const renderFilter = (view: InboxView, unread: boolean, label: string, current: boolean) => (
    <Link
      from={Route.fullPath}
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

  return (
    <NotificationsPage
      filters={filters}
      token={token}
      renderFilter={renderFilter}
      renderRepository={(ownerId, repositoryId) => (
        <Link to="/repositories/$ownerId/$repositoryId" params={{ ownerId, repositoryId }}>
          {m.open_repository()}
        </Link>
      )}
      renderAcceptedTarget={(ownerId, repositoryId) =>
        repositoryId ? (
          <Link to="/repositories/$ownerId/$repositoryId" params={{ ownerId, repositoryId }}>
            {m.open_repo_en()}
          </Link>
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
      }
      renderSource={(notice) =>
        notice.resourceKind === 'discussion' ? (
          <Link
            to="/repositories/$ownerId/$repositoryId/discussions/$discussionNumber"
            params={{
              ownerId: notice.ownerId,
              repositoryId: notice.repositoryId,
              discussionNumber: String(notice.number),
            }}
          >
            Discussion #{notice.number} {notice.title}
          </Link>
        ) : notice.resourceKind === 'pull' ? (
          <Link
            to="/repositories/$ownerId/$repositoryId/pulls"
            params={{ ownerId: notice.ownerId, repositoryId: notice.repositoryId }}
            search={{ pull: notice.number }}
            hash={'pull-' + notice.number}
          >
            PR #{notice.number} {notice.title}
          </Link>
        ) : (
          <Link
            to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
            params={{
              ownerId: notice.ownerId,
              repositoryId: notice.repositoryId,
              issueNumber: String(notice.number),
            }}
          >
            #{notice.number} {notice.title}
          </Link>
        )
      }
      onPage={(cursor, sort) =>
        void navigate({ search: (previous) => ({ ...previous, cursor, sort }) })
      }
      onFilters={(patch) =>
        void navigate({ search: (previous) => ({ ...previous, ...patch, cursor: undefined }) })
      }
      renderWatched={(repository) => (
        <Link to="/repositories/$ownerId/$repositoryId" params={repository}>
          {repository.repositoryName}
        </Link>
      )}
      lineSettings={
        <Link to="/profile" search={{ tab: 'settings' }}>
          {m.open_personal_settings()}
        </Link>
      }
    />
  )
}
