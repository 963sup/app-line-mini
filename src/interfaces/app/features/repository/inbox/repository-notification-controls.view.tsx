import { useRepository } from '../repository-use-repository.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Trash2 } from 'lucide-react'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Checkbox } from '@/interfaces/shadcn/components/ui/checkbox'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/interfaces/shadcn/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/interfaces/shadcn/components/ui/dropdown-menu'
import type {
  InboxSort,
  NotificationRepository,
} from '../../../../../contexts/communication/contracts/notification-client.api'
import { run as setSubscription } from '../../../../../contexts/communication/adapters/inbound/functions/repository/subscription/set-subscription.functions'
import { watchViews } from '../repository-query-keys.model'
import { inboxOptions } from './repository-inbox-query.model'
import type {
  InboxGroup,
  NotificationFilters,
  NotificationPanel,
} from './repository-inbox-query.model'

type Preset = Pick<NotificationFilters, 'repository' | 'term' | 'unread' | 'sort' | 'group'> & {
  id: string
  name: string
}
type Preferences = { sort: InboxSort; group: InboxGroup; presets: Array<Preset> }
type RepositoryCount = NotificationRepository & { count: number }
const defaults: Preferences = { sort: 'newest', group: 'date', presets: [] }

function readSettings(key: string): Preferences {
  const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
  if (!value || typeof value !== 'object') return defaults
  const { sort, group, presets } = value as Record<string, unknown>
  return {
    sort: sort === 'oldest' ? 'oldest' : 'newest',
    group: group === 'repository' ? 'repository' : 'date',
    presets: Array.isArray(presets)
      ? presets.flatMap((item: unknown) => {
          if (!item || typeof item !== 'object') return []
          const {
            id,
            name,
            repository,
            term,
            unread,
            sort: inputSort,
            group: inputGroup,
          } = item as Record<string, unknown>
          if (typeof id !== 'string' || typeof name !== 'string') return []
          return [
            {
              id,
              name,
              repository: typeof repository === 'string' ? repository : undefined,
              term: typeof term === 'string' ? term : undefined,
              unread: unread === true ? (true as const) : undefined,
              sort: inputSort === 'oldest' ? ('oldest' as const) : ('newest' as const),
              group: inputGroup === 'repository' ? ('repository' as const) : ('date' as const),
            },
          ]
        })
      : [],
  }
}

export function useNotificationPreferences(subject: string) {
  const key = 'notification.preferences:' + subject
  const [preferences, setPreferences] = useState(defaults)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  useEffect(() => {
    try {
      setPreferences(readSettings(key))
      setReady(true)
    } catch {
      setError(m.notification_preferences_read_failed())
    }
  }, [key])
  function saveNotificationPreferences(next: Preferences) {
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setPreferences(next)
      setError('')
      return true
    } catch {
      setError(m.notification_preferences_write_failed())
      return false
    }
  }
  return { preferences, save: saveNotificationPreferences, error, ready }
}

export function NotificationSidebar({
  repositories,
  repositoryError,
  loading,
  filters,
  settings,
  sort,
  group,
  onFilters,
  navigation,
}: {
  repositories: Array<RepositoryCount>
  repositoryError?: string
  loading: boolean
  filters: NotificationFilters
  settings: ReturnType<typeof useNotificationPreferences>
  sort: InboxSort
  group: InboxGroup
  onFilters: (patch: Partial<NotificationFilters>) => void
  navigation: ReactNode
}) {
  const { preferences, save, ready } = settings
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [term, setTerm] = useState('')
  const [repository, setRepository] = useState('')
  const [unread, setUnread] = useState(false)
  return (
    <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">Filters</h2>
        {preferences.presets.map(({ id, name: itemName, ...preset }) => (
          <div className="flex items-center gap-1" key={id}>
            <Button
              className="min-w-0 flex-1 justify-start"
              variant="ghost"
              onClick={() =>
                onFilters({
                  panel: undefined,
                  view: undefined,
                  ...preset,
                })
              }
            >
              <span className="truncate">{itemName}</span>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={m.delete_filter_named({ name: itemName })}
              onClick={() =>
                save({
                  ...preferences,
                  presets: preferences.presets.filter((filter) => filter.id !== id),
                })
              }
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        ))}
        <Button
          variant="outline"
          disabled={!ready}
          onClick={() => {
            setName('')
            setTerm(filters.term ?? '')
            setRepository(filters.repository ?? '')
            setUnread(filters.unread === true)
            setOpen(true)
          }}
        >
          Add new filter
        </Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add new filter</DialogTitle>
            </DialogHeader>
            <form
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault()
                if (
                  name.trim() &&
                  save({
                    ...preferences,
                    presets: [
                      ...preferences.presets,
                      {
                        id: crypto.randomUUID(),
                        name: name.trim(),
                        term: term.trim() || undefined,
                        repository: repository || undefined,
                        unread: unread || undefined,
                        sort,
                        group,
                      },
                    ],
                  })
                )
                  setOpen(false)
              }}
            >
              <label className="grid gap-1 text-sm">
                {m.name()}
                <Input
                  required
                  maxLength={50}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <label className="grid gap-1 text-sm">
                {m.keyword()}
                <Input
                  maxLength={128}
                  value={term}
                  onChange={(event) => setTerm(event.target.value)}
                />
              </label>
              <RepositorySelect
                repositories={repositories}
                value={repository}
                onChange={setRepository}
              />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={unread}
                  onCheckedChange={(checked) => setUnread(checked === true)}
                />
                {m.unread_only()}
              </label>
              {settings.error && <p role="alert">{settings.error}</p>}
              <DialogFooter>
                <Button type="submit" disabled={!name.trim()}>
                  {m.save_filter()}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">{m.repositories()}</h2>
        {repositoryError && <p role="alert">{repositoryError}</p>}
        {loading && (
          <p role="status" className="text-sm">
            {m.loading_notification_counts()}
          </p>
        )}
        {!repositoryError && !loading && repositories.length === 0 && (
          <p className="text-sm text-muted-foreground">{m.no_pending_repository_notifications()}</p>
        )}
        {filters.repository && (
          <Button size="sm" variant="outline" onClick={() => onFilters({ repository: undefined })}>
            {m.clear_repository_filter()}
          </Button>
        )}
        <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1">
          {repositories.map((repo) => (
            <li key={repo.repositoryId} className="min-w-0">
              <Button
                variant={repo.repositoryId === filters.repository ? 'secondary' : 'ghost'}
                className="w-full justify-between gap-2"
                aria-pressed={repo.repositoryId === filters.repository}
                title={repo.repositoryName}
                aria-label={m.repository_notification_count({
                  name: repo.repositoryName,
                  count: repo.count,
                })}
                onClick={() => onFilters({ panel: undefined, repository: repo.repositoryId })}
              >
                <span className="min-w-0 flex-1 truncate text-left">{repo.repositoryName}</span>
                <Badge variant="secondary">{repo.count}</Badge>
              </Button>
            </li>
          ))}
        </ul>
      </div>
      {navigation}
      {settings.error && !open && <p role="alert">{settings.error}</p>}
    </aside>
  )
}

export function ManageNotifications({ onPanel }: { onPanel: (panel: NotificationPanel) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className="justify-between" />}>
        {m.manage_notifications_nav()} <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onClick={() => onPanel('settings')}>
          {m.notification_settings_nav()}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onPanel('watching')}>
          {m.watched_repositories_nav()}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onPanel('subscriptions')}>
          {m.subscriptions_nav()}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function RepositorySelect({
  repositories,
  value,
  onChange,
}: {
  repositories: Array<NotificationRepository>
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="grid gap-1 text-sm">
      {m.repository()}
      <NativeSelect value={value} onChange={(event) => onChange(event.target.value)}>
        <NativeSelectOption value="">{m.all_repositories_zh()}</NativeSelectOption>
        {value && !repositories.some((repo) => repo.repositoryId === value) && (
          <NativeSelectOption value={value}>{m.currently_filtered_repository()}</NativeSelectOption>
        )}
        {repositories.map((repo) => (
          <NativeSelectOption key={repo.repositoryId} value={repo.repositoryId}>
            {repo.repositoryName}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </label>
  )
}

export function SortControl({
  value,
  onChange,
}: {
  value: InboxSort
  onChange: (sort: InboxSort) => void
}) {
  return (
    <label className="grid gap-1 text-sm">
      Sort by
      <NativeSelect
        value={value}
        onChange={(event) => onChange(event.target.value === 'oldest' ? 'oldest' : 'newest')}
      >
        <NativeSelectOption value="newest">Newest to oldest</NativeSelectOption>
        <NativeSelectOption value="oldest">Oldest to newest</NativeSelectOption>
      </NativeSelect>
    </label>
  )
}

export function GroupControl({
  value,
  onChange,
}: {
  value: InboxGroup
  onChange: (group: InboxGroup) => void
}) {
  return (
    <label className="grid gap-1 text-sm">
      Group by
      <NativeSelect
        value={value}
        onChange={(event) => onChange(event.target.value === 'repository' ? 'repository' : 'date')}
      >
        <NativeSelectOption value="date">Date</NativeSelectOption>
        <NativeSelectOption value="repository">{m.repository()}</NativeSelectOption>
      </NativeSelect>
    </label>
  )
}

export function WatchedRepositories({
  subject,
  renderRepository,
}: {
  subject: string
  renderRepository: (repo: NotificationRepository) => ReactNode
}) {
  const query = useRepository().useView(
    'notifications',
    inboxOptions(subject, { overview: 'watching' }),
  )
  const cache = useQueryClient()
  const change = useRepository().useCommand('notifications.manage', {
    mutationFn: async (repositoryId: string) => {
      const result = await setSubscription({
        data: { subject, repositoryId, policy: { mode: 'participating' } },
      })
      if (result.status !== 'ok') throw result
      return repositoryId
    },
    onSettled: (_data, error, repositoryId) =>
      refreshFamilies(cache, watchViews({ subject, repositoryId }, error !== null)),
  })
  if (query.isPending) return <p role="status">{m.loading_watched_repositories()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const repositories = query.data.watching ?? []
  return (
    <section aria-label={m.watched_repositories_nav()} className="grid gap-3">
      <h2 className="font-semibold">
        {m.watched_repositories_nav()} <Badge variant="secondary">{repositories.length}</Badge>
      </h2>
      {repositories.length ? (
        <ul className="resource-list">
          {repositories.map((repository) => (
            <li
              className="resource-list-row flex flex-wrap items-center justify-between gap-2"
              key={repository.repositoryId}
            >
              <span className="min-w-0 wrap-anywhere">{renderRepository(repository)}</span>
              <Button
                variant="outline"
                disabled={change.isPending}
                onClick={() => change.mutate(repository.repositoryId)}
              >
                {m.unwatch()}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="resource-list-empty">{m.no_watched_repositories()}</p>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
