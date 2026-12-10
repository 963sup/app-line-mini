import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { AssignmentNotice } from '../../../../contexts/notification/contracts/client'
import { failureText } from '../../../feedback/failure-text'
import { inboxOptions } from './inbox-query'

export function NotificationFeed({
  subject,
  renderNotice,
}: {
  subject: string
  renderNotice: (notice: AssignmentNotice) => ReactNode
}) {
  const query = useQuery(inboxOptions(subject, { view: 'inbox', sort: 'newest' }))
  if (query.isPending) return <p role="status">載入近期指派通知…</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (!query.data.notices.length) return <p>目前沒有近期指派通知。</p>
  return (
    <ul aria-label="近期指派通知" className="grid gap-3 break-words [&_a]:underline">
      {query.data.notices.map((notice) => (
        <li key={notice.threadId}>
          {notice.repositoryName} · {renderNotice(notice)}
        </li>
      ))}
    </ul>
  )
}
