import * as m from '@/app/i18n/generated/messages.js'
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
      <section className="ui-panel-spacious" aria-label={m.assigned_to_me()}>
        <h2 className="font-semibold">{m.assigned_to_me()}</h2>
        <GlobalResources
          key={subject}
          subject={subject}
          view={{ kind: 'issue', assigned: true, state: 'open' }}
          renderHit={renderHit}
          preview
        />
        {issuesLink}
      </section>
      <section className="ui-panel-spacious" aria-label={m.unread_notifications()}>
        <h2 className="font-semibold">{m.unread_notifications()}</h2>
        <UnreadSummary subject={subject} />
        {inboxLink}
      </section>
    </div>
  )
}
