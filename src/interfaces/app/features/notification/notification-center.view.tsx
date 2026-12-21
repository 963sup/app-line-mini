import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ComponentProps, ReactNode } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type {
  InboxCursor,
  InboxSort,
  InboxView,
  NotificationRepository,
} from '../../../../contexts/communication/contracts/notification-client.api'
import { NotificationInbox } from './notification-inbox.view'
import { inboxOptions, useNotificationView } from './notification-inbox-query.model'
import type { NotificationFilters } from './notification-inbox-query.model'
import {
  GroupControl,
  ManageNotifications,
  NotificationSidebar,
  RepositorySelect,
  SortControl,
  WatchedRepositories,
  useNotificationPreferences,
} from './notification-controls.view'

export function NotificationCenter({
  subject,
  filters,
  onFilters,
  onPage,
  renderFilter,
  renderSource,
  renderWatched,
  refreshContributors,
  lineSettings,
  invitations,
  reviews,
  pendingInvitations,
}: {
  subject: string
  filters: NotificationFilters
  onFilters: (patch: Partial<NotificationFilters>) => void
  onPage: (cursor?: InboxCursor, sort?: InboxSort) => void
  renderFilter: (view: InboxView, unread: boolean, label: string, current: boolean) => ReactNode
  renderSource: ComponentProps<typeof NotificationInbox>['renderSource']
  renderWatched: (repository: NotificationRepository) => ReactNode
  refreshContributors: (repositoryId: string) => Promise<void>
  lineSettings: ReactNode
  invitations: ReactNode
  reviews?: ReactNode
  pendingInvitations?: ReactNode
}) {
  const settings = useNotificationPreferences(subject)
  const summary = useNotificationView('notifications', {
    ...inboxOptions(subject, { overview: 'repositories' }),
    enabled: filters.panel !== 'invitations',
  })
  const subscriptions = useNotificationView('notifications', {
    ...inboxOptions(subject, { overview: 'subscriptions' }),
    enabled: filters.panel === 'subscriptions',
  })
  const subscriptionRepositories = subscriptions.data?.repositories ?? []
  const repositories = summary.data?.repositories ?? []
  const view = filters.panel === 'subscriptions' ? 'subscriptions' : (filters.view ?? 'inbox')
  const sort = filters.sort ?? (filters.cursor ? 'newest' : settings.preferences.sort)
  const group = filters.group ?? settings.preferences.group
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(12rem,15rem)_minmax(0,1fr)]">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
        <nav aria-label={m.notification_views()} className="page-subnav">
          {renderFilter('inbox', false, m.inbox_nav(), !filters.panel && view === 'inbox')}
          {renderFilter('saved', false, m.saved_nav(), !filters.panel && view === 'saved')}
          {renderFilter('done', false, m.notification_done(), !filters.panel && view === 'done')}
          <button
            type="button"
            aria-current={filters.panel === 'invitations' ? 'page' : undefined}
            onClick={() =>
              onFilters({
                panel: 'invitations',
                view: undefined,
                unread: undefined,
                repository: undefined,
                term: undefined,
              })
            }
          >
            {m.invitations_nav()}
          </button>
        </nav>
        {filters.panel !== 'invitations' && (
          <NotificationSidebar
            repositories={repositories}
            loading={summary.isPending}
            repositoryError={summary.isError ? failureText(summary.error) : undefined}
            filters={filters}
            settings={settings}
            sort={sort}
            group={group}
            onFilters={onFilters}
            navigation={
              <ManageNotifications
                onPanel={(panel) =>
                  onFilters({ panel, repository: undefined, term: undefined, unread: undefined })
                }
              />
            }
          />
        )}
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
        {filters.panel && filters.panel !== 'invitations' && (
          <nav aria-label={m.notification_management()} className="resource-tabs">
            {(['watching', 'subscriptions', 'settings'] as const).map((panel) => (
              <Button
                key={panel}
                variant={filters.panel === panel ? 'secondary' : 'ghost'}
                aria-current={filters.panel === panel ? 'page' : undefined}
                onClick={() =>
                  onFilters({ panel, repository: undefined, term: undefined, unread: undefined })
                }
              >
                {
                  {
                    watching: m.watching_nav(),
                    subscriptions: m.subscriptions_nav(),
                    settings: m.notification_settings_nav(),
                  }[panel]
                }
              </Button>
            ))}
          </nav>
        )}
        {filters.panel === 'invitations' ? (
          invitations
        ) : filters.panel === 'watching' ? (
          <WatchedRepositories
            subject={subject}
            renderRepository={renderWatched}
            refreshContributors={refreshContributors}
          />
        ) : filters.panel === 'settings' ? (
          <section
            aria-label={m.notification_settings_nav()}
            className="grid gap-4 ui-panel-spacious"
          >
            <h2 className="font-semibold">{m.notification_settings_nav()}</h2>
            <div className="grid gap-2">
              <h3 className="text-sm font-medium">{m.app_inbox()}</h3>
              <p className="text-sm text-muted-foreground">{m.notification_local_settings()}</p>
              <fieldset disabled={!settings.ready} className="flex flex-wrap gap-3">
                <SortControl
                  value={settings.preferences.sort}
                  onChange={(inputSort) =>
                    settings.save({ ...settings.preferences, sort: inputSort })
                  }
                />
                <GroupControl
                  value={settings.preferences.group}
                  onChange={(inputGroup) =>
                    settings.save({ ...settings.preferences, group: inputGroup })
                  }
                />
              </fieldset>
            </div>
            <div className="grid gap-2 border-t pt-4">
              <h3 className="text-sm font-medium">{m.subscription_management()}</h3>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => onFilters({ panel: 'watching' })}>
                  {m.watched_repositories_nav()}
                </Button>
                <Button variant="outline" onClick={() => onFilters({ panel: 'subscriptions' })}>
                  {m.subscriptions_nav()}
                </Button>
              </div>
            </div>
            <div className="grid gap-2 border-t pt-4">
              <h3 className="text-sm font-medium">{m.line_group_notifications()}</h3>
              {lineSettings}
            </div>
          </section>
        ) : (
          <>
            {!filters.panel && view === 'inbox' && (
              <>
                {pendingInvitations}
                {reviews}
              </>
            )}
            {filters.panel === 'subscriptions' && (
              <h2 className="font-semibold">
                {m.subscriptions_nav()}{' '}
                {subscriptions.data && (
                  <span>
                    ({subscriptionRepositories.reduce((total, repo) => total + repo.count, 0)})
                  </span>
                )}{' '}
                <span className="text-sm font-normal text-muted-foreground">
                  {m.issue_assignment_suffix()}
                </span>
              </h2>
            )}
            {filters.panel === 'subscriptions' && subscriptions.isError && (
              <p role="alert">{failureText(subscriptions.error)}</p>
            )}
            <div className="flex flex-wrap items-end gap-2">
              {view === 'inbox' && (
                <nav className="resource-tabs flex gap-3" aria-label={m.read_status()}>
                  {renderFilter('inbox', false, 'All', !filters.unread)}
                  {renderFilter('inbox', true, 'Unread', !!filters.unread)}
                </nav>
              )}
              {view === 'subscriptions' && (
                <RepositorySelect
                  repositories={subscriptionRepositories}
                  value={filters.repository ?? ''}
                  onChange={(repository) => onFilters({ repository: repository || undefined })}
                />
              )}
              <form
                key={filters.term ?? ''}
                className="flex min-w-40 flex-1 items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  const term = new FormData(event.currentTarget).get('term')
                  onFilters({
                    term: typeof term === 'string' ? term.trim() || undefined : undefined,
                  })
                }}
              >
                <Input
                  className="min-w-0 flex-1"
                  name="term"
                  aria-label={m.search_notifications_nav()}
                  placeholder={m.search_notifications_nav()}
                  type="search"
                  defaultValue={filters.term}
                  maxLength={128}
                />
                <Button type="submit" variant="outline">
                  {m.search_button()}
                </Button>
                {filters.term && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => onFilters({ term: undefined })}
                  >
                    {m.clear_search()}
                  </Button>
                )}
              </form>
              <SortControl value={sort} onChange={(inputSort) => onFilters({ sort: inputSort })} />
              <GroupControl
                value={group}
                onChange={(inputGroup) => onFilters({ group: inputGroup })}
              />
            </div>
            <NotificationInbox
              key={JSON.stringify([
                view,
                filters.unread,
                filters.repository,
                filters.term,
                filters.cursor,
                sort,
                group,
              ])}
              subject={subject}
              view={view}
              unread={!!filters.unread}
              repositoryId={filters.repository}
              term={filters.term}
              sort={sort}
              group={group}
              cursor={filters.cursor}
              onPage={(cursor) => onPage(cursor, cursor ? sort : filters.sort)}
              renderSource={renderSource}
            />
          </>
        )}
      </div>
    </div>
  )
}
