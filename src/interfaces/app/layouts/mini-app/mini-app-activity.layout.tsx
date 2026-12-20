import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense, lazy } from 'react'
import type { ReactNode } from 'react'

const ConversationTimeline = lazy(async () => ({
  default: (await import('../../features/conversation/timeline/conversation-timeline.entry'))
    .ConversationTimeline,
}))

/** Home and Feed share the same subject-scoped chronology, after the primary content on mobile. */
export function ActivityLayout({ subject, children }: { subject: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,19rem)]">
      <div className="grid min-w-0 gap-4">{children}</div>
      <aside aria-label={m.label_timeline()} className="ui-panel-spacious min-w-0">
        <Suspense fallback={<p role="status">{m.loading_timeline()}</p>}>
          <ConversationTimeline key={subject} subject={subject} />
        </Suspense>
      </aside>
    </div>
  )
}
