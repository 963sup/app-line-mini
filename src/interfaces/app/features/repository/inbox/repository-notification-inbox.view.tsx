import { refreshMatching } from '../../../query/query-refresh.model'
import { useRepository } from '../repository-use-repository.model'
import { formatDate, formatTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Checkbox } from '@/interfaces/shadcn/components/ui/checkbox'
import { noticeViews } from '../repository-query-keys.model'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import type {
  AssignmentNotice,
  InboxCursor,
  InboxGroup,
  InboxSort,
  InboxView,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'
import type { NoticeState } from '../../../../../contexts/communication/contracts/notification-client.api'
import { run as changeState } from '../../../../../contexts/communication/adapters/inbound/functions/repository/inbox/set-notice-state.functions'
import { inboxOptions } from './repository-inbox-query.model'

type InboxProps = {
  subject: string
  cursor?: InboxCursor
  onPage: (cursor?: InboxCursor) => void
  view: InboxView
  unread: boolean
  repositoryId?: string
  term?: string
  sort: InboxSort
  group: InboxGroup
  renderSource: (notice: AssignmentNotice) => ReactNode
}

function NotificationItem({
  subject,
  notice,
  selected,
  toggle,
  afterChange,
  renderSource,
  subscriptions,
}: {
  subject: string
  notice: AssignmentNotice
  afterChange: () => void
  subscriptions: boolean
  selected: boolean
  toggle: () => void
  renderSource: InboxProps['renderSource']
}) {
  const client = useQueryClient()
  const update = useRepository().useCommand('notifications.update', {
    mutationFn: async (intent: NoticeState) => {
      const result = await changeState({ data: { ...intent, subject } })
      if (result.status !== 'ok') throw result
    },
    onSettled: async (_data, error, intent) => {
      afterChange()
      await refreshMatching(client, noticeViews(subject, error === null ? intent.field : undefined))
    },
  })
  return (
    <li className="resource-list-row grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1">
        <Checkbox
          className="mt-1"
          aria-label={m.select_notice_named({ title: notice.title })}
          checked={selected}
          onCheckedChange={toggle}
        />
        <span className={notice.read ? 'break-words text-sm' : 'break-words text-sm font-semibold'}>
          {!notice.read && <span aria-label={m.unread_zh()}>• </span>}
          {renderSource(notice)}
        </span>
        <p className="col-start-2 text-xs text-muted-foreground">
          <span className="break-all">{notice.repositoryName}</span> ·{' '}
          {
            {
              assignment: m.notice_assignment(),
              mention: m.notice_mention(),
              participation: m.notice_participation(),
              subscription: m.notice_subscription(),
              watch: m.notice_watch(),
              review: m.notice_review(),
            }[notice.reason ?? 'assignment']
          }{' '}
          ·{' '}
          <time dateTime={new Date(notice.occurredAt).toISOString()}>
            {formatTime(notice.occurredAt, {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </time>
        </p>
      </div>
      <div className="flex flex-wrap gap-1">
        {(subscriptions
          ? (['subscribed'] as const)
          : (['read', 'saved', 'done', 'subscribed'] as const)
        ).map((field) => (
          <Button
            key={field}
            variant="ghost"
            size="sm"
            disabled={update.isPending}
            aria-pressed={
              field === 'subscribed'
                ? notice.subscribed !== false && notice.resourceSubscribed !== false
                : notice[field]
            }
            onClick={() =>
              update.mutate({
                field,
                value:
                  field === 'subscribed'
                    ? notice.subscribed === false || notice.resourceSubscribed === false
                    : !notice[field],
                threadIds: [notice.threadId],
              })
            }
          >
            {subscriptions
              ? m.unsubscribe()
              : {
                  read: m.read_zh(),
                  saved: m.saved_zh(),
                  done: m.notification_done(),
                  subscribed: m.subscribe_source_notifications(),
                }[field]}
          </Button>
        ))}
      </div>
      {update.isError && <p role="alert">{failureText(update.error)}</p>}
    </li>
  )
}

export function NotificationInbox({
  subject,
  view,
  unread,
  repositoryId,
  cursor,
  onPage,
  term,
  sort,
  group,
  renderSource,
}: InboxProps) {
  const { useView, useCommand } = useRepository()
  const query = useView(
    'notifications',
    inboxOptions(subject, { view, unread, repositoryId, cursor, term, sort }),
  )
  const subscriptions = view === 'subscriptions'
  const [selected, select] = useState<Array<string>>([])
  const client = useQueryClient()
  const bulk = useCommand('notifications.bulk', {
    mutationFn: async (field: 'read' | 'saved' | 'done' | 'subscribed') => {
      const result = await changeState({
        data: { subject, threadIds: selected, field, value: field !== 'subscribed' },
      })
      if (result.status !== 'ok') throw result
    },
    onSettled: async (_data, error, field) => {
      select([])
      if (cursor) onPage()
      await refreshMatching(client, noticeViews(subject, error === null ? field : undefined))
    },
  })
  if (query.isPending) return <p role="status">{m.loading_notifications()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        {cursor && <Button onClick={() => onPage()}>{m.return_first_page()}</Button>}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  const visible = query.data.notices

  return (
    <div
      role="region"
      aria-label={m.notification_inbox()}
      className="grid min-w-0 max-w-5xl grid-cols-[minmax(0,1fr)] gap-3"
    >
      {visible.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2">
            <Checkbox
              aria-label={m.select_page()}
              checked={visible.every((n) => selected.includes(n.threadId))}
              onCheckedChange={(checked) => select(checked ? visible.map((n) => n.threadId) : [])}
            />
            {m.select_page()}
          </label>
          {selected.length > 0 &&
            (subscriptions ? (['subscribed'] as const) : (['read', 'saved', 'done'] as const)).map(
              (field) => (
                <Button key={field} disabled={bulk.isPending} onClick={() => bulk.mutate(field)}>
                  {
                    {
                      read: m.mark_read(),
                      saved: m.save(),
                      done: m.mark_notification_done(),
                      subscribed: m.unsubscribe(),
                    }[field]
                  }
                  （{selected.length}）
                </Button>
              ),
            )}
          {bulk.isError && <p role="alert">{failureText(bulk.error)}</p>}
        </div>
      )}
      <NotificationList
        visible={visible}
        group={group}
        renderItem={(n) => (
          <NotificationItem
            key={n.threadId}
            subscriptions={subscriptions}
            afterChange={() => {
              if (cursor) onPage()
            }}
            selected={selected.includes(n.threadId)}
            toggle={() =>
              select((current) =>
                current.includes(n.threadId)
                  ? current.filter((id) => id !== n.threadId)
                  : [...current, n.threadId],
              )
            }
            subject={subject}
            notice={n}
            renderSource={renderSource}
          />
        )}
      />
      {cursor && <Button onClick={() => onPage()}>{m.return_first_page()}</Button>}
      {query.data.nextCursor && (
        <Button onClick={() => onPage(query.data.nextCursor ?? undefined)}>{m.next_page()}</Button>
      )}
      {!visible.length && (
        <p className="resource-list-empty" role="status">
          {query.data.nextCursor
            ? m.no_items_continue_search()
            : subscriptions
              ? m.no_matching_subscriptions()
              : m.no_matching_notifications()}
        </p>
      )}
    </div>
  )
}

function NotificationList({
  visible,
  group,
  renderItem,
}: {
  visible: ReadonlyArray<AssignmentNotice>
  group: InboxGroup
  renderItem: (notice: AssignmentNotice) => ReactNode
}) {
  const groups = new Map<string, { label: string; notices: Array<AssignmentNotice> }>()
  for (const notice of visible) {
    const date = formatDate(notice.occurredAt)
    const key = group === 'repository' ? notice.repositoryId : date
    const entry = groups.get(key) ?? {
      label: group === 'repository' ? notice.repositoryName : date,
      notices: [],
    }
    entry.notices.push(notice)
    groups.set(key, entry)
  }
  return [...groups].map(([id, { label, notices }]) => (
    <div key={id} className="grid min-w-0 gap-2">
      <h2 className="min-w-0 wrap-anywhere text-sm font-semibold">{label}</h2>
      <ul className="resource-list">{notices.map(renderItem)}</ul>
    </div>
  ))
}
