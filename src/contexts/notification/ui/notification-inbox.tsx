import { failureText } from '../../../integrations/http/failure-text'
import type { ReactNode } from 'react'
import { queryOptions, useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../shadcn/components/ui/button'
import type { AssignmentNotice } from '../contracts/index'
import type { NoticeState } from '../application/ports/out/set-notice-state'
import { run as readInbox } from '../adapters/in/read-inbox.functions'
import { run as changeState } from '../adapters/in/set-notice-state.functions'
const inboxOptions = (subject: string) =>
  queryOptions({
    queryKey: ['notification.inbox', subject],
    queryFn: async ({ signal }) => {
      const result = await readInbox({ data: { subject }, signal })
      if (result.status !== 'ok') throw result
      return result.notices
    },
  })
export function NotificationInbox({
  subject,
  renderSource,
}: {
  subject: string
  renderSource: (notice: AssignmentNotice) => ReactNode
}) {
  const options = inboxOptions(subject),
    query = useQuery(options),
    client = useQueryClient()
  const update = useMutation({
    mutationFn: async (intent: NoticeState) => {
      const result = await changeState({ data: { ...intent, subject } })
      if (result.status !== 'ok') throw result
    },
    onSettled: () => client.invalidateQueries({ queryKey: options.queryKey }),
  })
  if (query.isPending) return <p role="status">載入通知…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  return (
    <section aria-label="通知收件匣">
      {query.data.length ? (
        <ul>
          {query.data.map((notice) => (
            <li
              key={notice.issueId + ':' + notice.version}
              className="flex flex-wrap gap-2 border-b py-2"
            >
              <span>指派給你</span>
              {renderSource(notice)}
              {(['read', 'saved', 'done'] as const).map((field) => (
                <Button
                  key={field}
                  disabled={update.isPending}
                  aria-pressed={notice[field]}
                  onClick={() =>
                    update.mutate({
                      field,
                      value: !notice[field],
                      issueId: notice.issueId,
                      version: notice.version,
                    })
                  }
                >
                  {{ read: '已讀', saved: '已儲存', done: '已完成' }[field]}
                </Button>
              ))}
            </li>
          ))}
        </ul>
      ) : (
        <p>目前沒有可顯示的通知。</p>
      )}
      {update.isError && <p role="alert">{failureText(update.error)}</p>}
    </section>
  )
}
