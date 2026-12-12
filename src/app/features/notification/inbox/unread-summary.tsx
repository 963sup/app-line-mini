import { useQuery } from '@tanstack/react-query'
import { inboxOptions } from './inbox-query'
import { Button } from '../../../../shadcn/components/ui/button'

export function UnreadSummary({ subject }: { subject: string }) {
  const query = useQuery(inboxOptions(subject, { view: 'inbox', unread: true }))
  if (query.isFetching) return <p role="status">載入未讀通知…</p>
  if (query.isError)
    return (
      <p role="alert">
        無法讀取通知。{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  if (!query.data) return null
  const count = query.data.notices.length
  return <p>{query.data.nextCursor ? `至少 ${count} 則未讀通知` : `${count} 則未讀通知`}</p>
}
