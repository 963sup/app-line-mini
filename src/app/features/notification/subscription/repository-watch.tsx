import * as m from '@/app/i18n/generated/messages.js'
import { Eye, ChevronDown } from 'lucide-react'
import { Button } from '@/shadcn/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
} from '@/shadcn/components/ui/dropdown-menu'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { WatchPolicy, WatchKind } from '../../../../contexts/notification/contracts/client.ts'
import { useRepositoryWatch } from './repository-watch-options'
import { run as setSubscription } from '../../../../routes/functions/notification/subscription/set-subscription.functions'
import { notificationScope, repositoryWatchKey } from '../query-keys'
import { failureText } from '@/app/feedback/failure-text'

/** Repository Watch selects supported notification categories; Thread delivery stays in Notification. */
export function RepositoryWatch(scope: { subject: string; repositoryId: string }) {
  const client = useQueryClient()
  const key = repositoryWatchKey(scope)
  const query = useRepositoryWatch(scope)
  const change = useMutation({
    mutationFn: async (policy: WatchPolicy) => {
      const result = await setSubscription({ data: { ...scope, policy } })
      if (result.status !== 'ok') throw result
      return result
    },
    onSuccess: (result) => {
      client.setQueryData(key, result)
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: notificationScope(scope.subject) }),
      ]),
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (!query.data) return null
  const { watching, policy, recent } = query.data
  const kinds = policy.mode === 'custom' ? policy.kinds : []
  const toggle = (kind: WatchKind, checked: boolean) => {
    const next = checked
      ? [...kinds.filter((item) => item !== kind), kind]
      : kinds.filter((item) => item !== kind)
    change.mutate(next.length ? { mode: 'custom', kinds: next } : { mode: 'participating' })
  }
  return (
    <div className="grid gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="outline" size="sm" disabled={change.isPending} />}
        >
          <Eye aria-hidden="true" /> {watching ? m.watching_nav() : m.tool_watch()}{' '}
          <ChevronDown aria-hidden="true" data-icon="inline-end" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72 max-w-[calc(100vw-2rem)]">
          <DropdownMenuRadioGroup
            value={policy.mode}
            onValueChange={(value) => {
              if (value === 'participating' || value === 'all') change.mutate({ mode: value })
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
            {policy.mode === 'legacy-closures' && (
              <DropdownMenuRadioItem value="legacy-closures" closeOnClick>
                {m.existing_issue_watch()}
              </DropdownMenuRadioItem>
            )}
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
          {watching && recent.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>{m.recently_closed_issues()}</DropdownMenuLabel>
                {recent.map((event) => (
                  <DropdownMenuLabel key={event.id}>Issue #{event.number}</DropdownMenuLabel>
                ))}
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
