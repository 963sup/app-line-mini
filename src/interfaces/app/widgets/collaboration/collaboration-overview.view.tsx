import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { AssignedIssueSummary } from '../resource-list/resource-list-public.entry'
import { UnreadSummary } from '../../features/repository/inbox/repository-inbox.entry'
import { OrganizationInsights } from '../organization/organization-public.entry'

/** Current personal observations and, when selected, the existing organization visibility metrics. */
export function CollaborationOverview({
  subject,
  organization,
  issuesLink,
  inboxLink,
}: {
  subject: string
  organization?: { id: string; name: string }
  issuesLink: ReactNode
  inboxLink: ReactNode
}) {
  return (
    <div className="grid gap-4">
      <section aria-label={m.personal_observations()} className="grid gap-3">
        <h2 className="font-semibold">{m.personal_observations()}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="ui-panel-spacious grid gap-3" aria-label={m.open_assigned_issues()}>
            <h3 className="font-medium">{m.open_assigned_issues()}</h3>
            <AssignedIssueSummary subject={subject} />
            {issuesLink}
          </section>
          <section className="ui-panel-spacious grid gap-3" aria-label={m.unread_notifications()}>
            <h3 className="font-medium">{m.unread_notifications()}</h3>
            <UnreadSummary subject={subject} />
            {inboxLink}
          </section>
        </div>
      </section>
      {organization && (
        <section className="ui-panel-spacious grid gap-3" aria-label={m.organization()}>
          <h2 className="font-semibold">{organization.name}</h2>
          <p className="text-sm text-muted-foreground">
            {m.organization_observations_description()}
          </p>
          <OrganizationInsights key={organization.id} id={organization.id} subject={subject} />
        </section>
      )}
    </div>
  )
}
