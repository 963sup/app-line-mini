import { Checkbox } from '@/shadcn/components/ui/checkbox'
import { notificationScope } from '../query-keys'
import { failureText } from '@/app/feedback/failure-text'
import { useState, type ReactNode } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import type {
  AssignmentNotice,
  InboxView,
  InboxGroup,
  InboxSort,
  InboxCursor,
} from '../../../../contexts/notification/contracts/client'
import type { NoticeState } from '../../../../contexts/notification/contracts/client.ts'
import { run as changeState } from '../../../../routes/functions/notification/inbox/set-notice-state.functions'
import { inboxOptions } from './inbox-query'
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

function NotificationRow({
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
  const update = useMutation({
    mutationFn: async (intent: NoticeState) => {
      const result = await changeState({ data: { ...intent, subject } })
      if (result.status !== 'ok') throw result
    },
    onSettled: async () => {
      afterChange()
      await client.invalidateQueries({ queryKey: notificationScope(subject) })
    },
  })
  return (
    <li className="resource-list-row grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1">
        <Checkbox
          className="mt-1"
          aria-label={'選取 ' + notice.title}
          checked={selected}
          onCheckedChange={toggle}
        />
        <span className={notice.read ? 'break-words text-sm' : 'break-words text-sm font-semibold'}>
          {!notice.read && <span aria-label="未讀">• </span>}
          {renderSource(notice)}
        </span>
        <p className="col-start-2 text-xs text-muted-foreground">
          <span className="break-all">{notice.repositoryName}</span> ·{' '}
          {
            {
              assignment: '指派給你',
              mention: '提及你',
              participation: '參與的活動',
              subscription: '訂閱的活動',
              watch: '關注的儲存庫',
              review: '審查請求',
            }[notice.reason ?? 'assignment']
          }{' '}
          ·{' '}
          <time dateTime={new Date(notice.occurredAt).toISOString()}>
            {new Date(notice.occurredAt).toLocaleTimeString('zh-TW', {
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
              ? '取消訂閱'
              : { read: '已讀', saved: '已儲存', done: '已完成', subscribed: '訂閱來源通知' }[
                  field
                ]}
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
  const query = useQuery(inboxOptions(subject, { view, unread, repositoryId, cursor, term, sort }))
  const subscriptions = view === 'subscriptions'
  const [selected, select] = useState<string[]>([])
  const client = useQueryClient()
  const bulk = useMutation({
    mutationFn: async (field: 'read' | 'saved' | 'done' | 'subscribed') => {
      const result = await changeState({
        data: { subject, threadIds: selected, field, value: field !== 'subscribed' },
      })
      if (result.status !== 'ok') throw result
    },
    onSettled: async () => {
      select([])
      if (cursor) onPage()
      await client.invalidateQueries({ queryKey: notificationScope(subject) })
    },
  })
  if (query.isPending) return <p role="status">載入通知…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} {cursor && <Button onClick={() => onPage()}>回到第一頁</Button>}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  const visible = query.data.notices
  const groups = new Map<string, { label: string; notices: AssignmentNotice[] }>()
  for (const notice of visible) {
    const date = new Date(notice.occurredAt).toLocaleDateString('zh-TW')
    const key = group === 'repository' ? notice.repositoryId : date
    const entry = groups.get(key) ?? {
      label: group === 'repository' ? notice.repositoryName : date,
      notices: [],
    }
    entry.notices.push(notice)
    groups.set(key, entry)
  }
  return (
    <div
      role="region"
      aria-label="通知收件匣"
      className="grid min-w-0 max-w-5xl grid-cols-[minmax(0,1fr)] gap-3"
    >
      {visible.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2">
            <Checkbox
              aria-label="選取本頁"
              checked={visible.every((n) => selected.includes(n.threadId))}
              onCheckedChange={(checked) => select(checked ? visible.map((n) => n.threadId) : [])}
            />
            選取本頁
          </label>
          {selected.length > 0 &&
            (subscriptions ? (['subscribed'] as const) : (['read', 'saved', 'done'] as const)).map(
              (field) => (
                <Button key={field} disabled={bulk.isPending} onClick={() => bulk.mutate(field)}>
                  {{ read: '標為已讀', saved: '儲存', done: '完成', subscribed: '取消訂閱' }[field]}
                  （{selected.length}）
                </Button>
              ),
            )}
          {bulk.isError && <p role="alert">{failureText(bulk.error)}</p>}
        </div>
      )}
      {[...groups].map(([id, { label, notices }]) => (
        <div key={id} className="grid min-w-0 gap-2">
          <h2 className="min-w-0 wrap-anywhere text-sm font-semibold">{label}</h2>
          <ul className="resource-list">
            {notices.map((n) => (
              <NotificationRow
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
            ))}
          </ul>
        </div>
      ))}
      {cursor && <Button onClick={() => onPage()}>回到第一頁</Button>}
      {query.data.nextCursor && (
        <Button onClick={() => onPage(query.data.nextCursor ?? undefined)}>下一頁</Button>
      )}
      {!visible.length && (
        <p className="resource-list-empty" role="status">
          {subscriptions ? '目前沒有符合條件的訂閱。' : '目前沒有符合條件的通知。'}
        </p>
      )}
    </div>
  )
}
