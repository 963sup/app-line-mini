import * as m from '@/app/i18n/generated/messages.js'
import { useQuery } from '@tanstack/react-query'
import { inboxOptions } from './inbox-query'
import { Button } from '../../../../shadcn/components/ui/button'

export function UnreadSummary({ subject }: { subject: string }) {
  const query = useQuery(inboxOptions(subject, { view: 'inbox', unread: true }))
  if (query.isFetching) return <p role="status">{m.loading_unread_notifications()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {m.notification_read_failed()}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  if (!query.data) return null
  const count = query.data.notices.length
  return <p>{query.data.nextCursor ? m.unread_minimum({ count }) : m.unread_count({ count })}</p>
}
