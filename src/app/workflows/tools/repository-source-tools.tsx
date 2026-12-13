import * as m from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import {
  RepositoryActions,
  RepositoryDiscussions,
  RepositoryMilestones,
} from '../../features/repository'
import { SourceReminderDisclosure } from '../../features/notification'
import type { RepositoryToolTarget, RepositoryToolAccess } from './repository-tool-scope'

/** The Calendar tool embeds the actual Milestone and Workflow capabilities. */
export function RepositoryCalendarSources({
  scope,
  access,
}: {
  scope: RepositoryToolTarget
  access: RepositoryToolAccess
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
          workflow="snapshot-inventory"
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

/** Only announcement categories are presented; all operations remain Repository-owned. */
export function RepositoryDiscussionAnnouncements({
  scope,
  access,
}: {
  scope: RepositoryToolTarget
  access: RepositoryToolAccess
}) {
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
        key={number ?? 'list'}
        scope={scope}
        announcementOnly
        number={number}
        canManage={access.canWrite}
        archived={access.archived}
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
