import { RepositoryLink } from '../../layouts/mini-app/mini-app-resource-navigation.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { lazy } from 'react'
import { isInboxCursor } from '../../../../contexts/communication/contracts/notification-client.api'
import type { InboxView } from '../../../../contexts/communication/contracts/notification-client.api'
import type { NotificationFilters } from '../../features/repository/inbox/repository-inbox.entry'
import { Link, createFileRoute, useLocation } from '@tanstack/react-router'

const NotificationsPage = lazy(async () => ({
  default: (await import('./notification-notifications.page')).NotificationsPage,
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
        <RepositoryLink params={{ ownerId, repositoryId }}>{m.open_repository()}</RepositoryLink>
      )}
      renderAcceptedTarget={(ownerId, repositoryId) =>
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
      }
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
      onPage={(cursor, sort) =>
        void navigate({ search: (previous) => ({ ...previous, cursor, sort }) })
      }
      onFilters={(patch) =>
        void navigate({ search: (previous) => ({ ...previous, ...patch, cursor: undefined }) })
      }
      renderWatched={(repository) => (
        <RepositoryLink params={repository}>{repository.repositoryName}</RepositoryLink>
      )}
      lineSettings={
        <Link to="/profile" search={{ tab: 'settings' }}>
          {m.open_personal_settings()}
        </Link>
      }
    />
  )
}
