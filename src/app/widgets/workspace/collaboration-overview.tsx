import type { ReactNode } from 'react'
import type { GlobalResource } from '../../../contexts/explore/contracts/client'
import { GlobalResources } from '../../features/explore'
import { UnreadSummary } from '../../features/notification'

export function CollaborationOverview({
  subject,
  renderHit,
  issuesLink,
  inboxLink,
}: {
  subject: string
  renderHit: (hit: GlobalResource) => ReactNode
  issuesLink: ReactNode
  inboxLink: ReactNode
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-lg border p-4" aria-label="指派給我">
        <h2 className="font-semibold">指派給我</h2>
        <GlobalResources
          key={subject}
          subject={subject}
          view={{ kind: 'issue', assigned: true, state: 'open' }}
          renderHit={renderHit}
          preview
        />
        {issuesLink}
      </section>
      <section className="rounded-lg border p-4" aria-label="未讀通知">
        <h2 className="font-semibold">未讀通知</h2>
        <UnreadSummary subject={subject} />
        {inboxLink}
      </section>
    </div>
  )
}
