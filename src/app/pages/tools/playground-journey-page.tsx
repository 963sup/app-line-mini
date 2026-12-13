import * as m from '@/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shadcn/components/ui/card'

export function PlaygroundJourneyPage({
  section,
  repository,
  project,
  appointment,
  attendance,
  notifications,
}: {
  section: 'scenarios' | 'activity'
  repository?: ReactNode
  project?: ReactNode
  appointment?: ReactNode
  attendance?: ReactNode
  notifications?: ReactNode
}) {
  const account = useMiniAppContext()?.account
  return (
    <section className="grid gap-4" aria-labelledby="playground-journey-heading">
      <h1 id="playground-journey-heading">
        {section === 'scenarios' ? m.business_scenario() : m.operations_events()}
      </h1>
      {!repository || !project ? (
        <p>{m.open_playground_seed_url()}</p>
      ) : section === 'scenarios' ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{m.plan_repository_issue()}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="list-decimal space-y-3 pl-5">
                <li>
                  {repository}
                  {m.journey_create_issue()}
                </li>
                <li>{m.select_demo_project()}</li>
                <li>
                  {project}
                  {m.journey_verify_issue()}
                </li>
              </ol>
            </CardContent>
          </Card>
          {appointment && (
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>{m.change_day_handover()}</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {appointment}
                {m.journey_verify_schedule()}
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{m.issue_inclusion_verification()}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <dl className="grid gap-2 sm:grid-cols-[auto_1fr]">
                <dt>Actor</dt>
                <dd>
                  {account
                    ? m.current_signed_in({ name: account.displayName, id: account.id })
                    : m.not_signed_in()}
                </dd>
                <dt>Resource</dt>
                <dd>{m.demo_repo_issue_project_items()}</dd>
                <dt>Action</dt>
                <dd>{m.create_issue_include_project()}</dd>
                <dt>Authorization</dt>
                <dd>{m.official_submission_checks()}</dd>
                <dt>Policy</dt>
                <dd>{m.source_inclusion_checks()}</dd>
                <dt>State</dt>
                <dd>
                  {repository} · {project}
                </dd>
                <dt>Event</dt>
                <dd>{m.no_public_delivery_observation()}</dd>
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{m.resource_activity_notifications()}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-4">
              {attendance}
              {notifications}
              {appointment}
            </CardContent>
          </Card>
        </>
      )}
    </section>
  )
}
