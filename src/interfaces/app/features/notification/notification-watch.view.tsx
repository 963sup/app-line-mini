import {
  repositoryWatchKey,
  useNotificationView,
  useWatchChange,
} from './notification-operations.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { ChevronDown, Eye } from 'lucide-react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/interfaces/shadcn/components/ui/dropdown-menu'
import type { WatchKind } from '../../../../contexts/communication/contracts/notification-client.api.ts'
import { run as readSubscription } from '../../../../contexts/communication/adapters/inbound/functions/repository/subscription/read-subscription.functions'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

/** Repository Watch selects supported notification categories; Thread delivery stays in Notification. */
export function RepositoryWatch({
  refreshContributors,
  ...scope
}: Parameters<typeof repositoryWatchKey>[0] & {
  refreshContributors: (repositoryId: string) => Promise<void>
}) {
  const query = useNotificationView('watch', {
    queryKey: repositoryWatchKey(scope),
    queryFn: async ({ signal }) => {
      const result = await readSubscription({ data: scope, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
  const change = useWatchChange(scope.subject, 'watch.change', refreshContributors)
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (!query.data) return null
  const { watching, policy } = query.data
  const kinds = policy.mode === 'custom' ? policy.kinds : []
  const toggle = (kind: WatchKind, checked: boolean) => {
    const next = checked
      ? [...kinds.filter((item) => item !== kind), kind]
      : kinds.filter((item) => item !== kind)
    change.mutate({
      repositoryId: scope.repositoryId,
      policy: next.length ? { mode: 'custom', kinds: next } : { mode: 'participating' },
    })
  }
  return (
    <div className="grid gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="outline" size="sm" disabled={change.isPending} />}
        >
          <Eye aria-hidden="true" />{' '}
          <span className="sr-only sm:not-sr-only">
            {policy.mode === 'ignored'
              ? m.ignore_repository_notifications()
              : watching
                ? m.watching_nav()
                : m.tool_watch()}
          </span>{' '}
          <ChevronDown className="hidden sm:block" aria-hidden="true" data-icon="inline-end" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72 max-w-[calc(100vw-2rem)]">
          <DropdownMenuRadioGroup
            value={policy.mode}
            onValueChange={(value) => {
              if (value === 'participating' || value === 'all' || value === 'ignored')
                change.mutate({ repositoryId: scope.repositoryId, policy: { mode: value } })
            }}
          >
            <DropdownMenuRadioItem value="participating" closeOnClick>
              <span className="grid gap-1">
                Participating
                <span className="text-xs text-muted-foreground">
                  {m.participation_notifications()}
                </span>
              </span>
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="all" closeOnClick>
              <span className="grid gap-1">
                All supported activity
                <span className="text-xs text-muted-foreground">
                  {m.all_connected_notification_activity()}
                </span>
              </span>
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="ignored" closeOnClick>
              {m.ignore_repository_notifications()}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Custom</DropdownMenuLabel>
            {(
              [
                { kind: 'issue', label: 'Issues' },
                { kind: 'pull', label: 'Pull requests' },
                { kind: 'discussion', label: 'Discussions' },
              ] as const
            ).map((item) => (
              <DropdownMenuCheckboxItem
                key={item.kind}
                checked={kinds.includes(item.kind)}
                disabled={change.isPending}
                onCheckedChange={(checked) => toggle(item.kind, checked)}
              >
                {item.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
