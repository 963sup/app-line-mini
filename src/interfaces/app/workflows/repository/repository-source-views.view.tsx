import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { snapshotWorkflow } from '../../../../contexts/collaboration/contracts/repository-client.api'
import { useState } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  RepositoryActions,
  RepositoryDiscussions,
  RepositoryMilestones,
} from '../../features/repository/repository-public.entry'
import { discussionAnnouncementReceipt } from '../../features/account/read-receipt/account-read-receipt.entry'
import { SourceReminderDisclosure } from '../../features/account/reminder/account-reminder.entry'
import type { RepositorySourceAccess, RepositorySourceTarget } from './repository-source-scope.view'

/** The Calendar tool embeds the actual Milestone and Workflow capabilities. */
export function RepositoryCalendarSources({
  scope,
  access,
}: {
  scope: RepositorySourceTarget
  access: RepositorySourceAccess
}) {
  const [runId, setRunId] = useState<string>()
  return (
    <>
      <section aria-label={m.repository_milestones()} className="grid gap-2">
        <h3>{m.repository_milestones()}</h3>
        <RepositoryMilestones
          scope={scope}
          canWrite={access.canWrite}
          renderReminder={(milestone) =>
            !access.archived && (
              <SourceReminderDisclosure
                subject={scope.subject}
                target={{
                  kind: 'milestone',
                  repositoryId: scope.repositoryId,
                  milestoneId: milestone.id,
                }}
              />
            )
          }
        />
      </section>
      <section aria-label={m.actions_scheduling_tool()} className="grid gap-2">
        <h3>{m.actions_scheduling_tool()}</h3>
        {runId && (
          <Button size="sm" variant="outline" onClick={() => setRunId(undefined)}>
            {m.back_run_records()}
          </Button>
        )}
        <RepositoryActions
          {...scope}
          workflow={snapshotWorkflow}
          runId={runId}
          renderRun={(id, label) => (
            <Button variant="link" onClick={() => setRunId(id)}>
              {label}
            </Button>
          )}
        />
      </section>
    </>
  )
}

/** Repository publishes announcements and Notification tracks the viewer's receipts. */
export function RepositoryDiscussionAnnouncements({ scope }: { scope: RepositorySourceTarget }) {
  const [number, setNumber] = useState<number>()
  return (
    <section className="grid gap-2">
      <h3>{m.discussion_announcements_tool()}</h3>
      {number !== undefined && (
        <Button variant="outline" onClick={() => setNumber(undefined)}>
          {m.back_discussions()}
        </Button>
      )}
      <RepositoryDiscussions
        announcementReceipt={discussionAnnouncementReceipt}
        key={number ?? 'list'}
        scope={scope}
        announcementOnly
        number={number}
        renderThread={(value, title) => (
          <Button variant="link" onClick={() => setNumber(value)}>
            #{value} {title}
          </Button>
        )}
        renderIssue={(value) => <span>Issue #{value}</span>}
      />
    </section>
  )
}
