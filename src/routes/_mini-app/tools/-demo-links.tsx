import * as m from '@/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'
import { PlaygroundJourneyPage } from '../../../app/pages/tools/playground-journey-page'
import { DemoPage } from '../../../app/pages/tools/demo-page'

export function DemoRoute({
  organizationId,
  enterpriseId,
  repositoryId,
  projectNumber,
  appointmentId,
}: {
  organizationId?: string
  enterpriseId?: string
  repositoryId?: string
  projectNumber?: string
  appointmentId?: string
}) {
  const resources =
    organizationId && enterpriseId
      ? [
          { label: 'Demo User', link: <Link to="/profile">{m.personal_profile_resources()}</Link> },
          {
            label: 'Demo Enterprise',
            link: (
              <Link
                to="/enterprises/$enterpriseId"
                params={{ enterpriseId }}
                search={{ workspace: enterpriseId }}
              >
                {m.enterprise_and_organizations()}
              </Link>
            ),
          },
          {
            label: 'Demo Enterprise Teams',
            link: (
              <Link
                to="/enterprises/$enterpriseId"
                params={{ enterpriseId }}
                search={{ workspace: enterpriseId, section: 'teams' }}
              >
                {m.explore_enterprise_teams()}
              </Link>
            ),
          },
          {
            label: 'Demo Organization',
            link: (
              <Link
                to="/organizations/$organizationId"
                params={{ organizationId }}
                search={{ workspace: organizationId }}
              >
                {m.organization_resources()}
              </Link>
            ),
          },
          {
            label: 'Demo Organization Teams',
            link: (
              <Link
                to="/organizations/$organizationId"
                params={{ organizationId }}
                search={{ workspace: organizationId, section: 'teams' }}
              >
                {m.explore_team_relationships()}
              </Link>
            ),
          },
          {
            label: 'Demo Repository',
            link: repositoryId ? (
              <Link
                to="/repositories/$ownerId/$repositoryId"
                params={{ ownerId: organizationId, repositoryId }}
                search={{ workspace: organizationId }}
              >
                {m.open_repository()}
              </Link>
            ) : (
              <Link
                to="/repositories/$ownerId"
                params={{ ownerId: organizationId }}
                search={{ workspace: organizationId }}
              >
                {m.organization_repositories()}
              </Link>
            ),
          },
          ...(repositoryId
            ? [
                {
                  label: 'Demo LINE Group',
                  link: (
                    <Link
                      to="/repositories/$ownerId/$repositoryId/settings"
                      params={{ ownerId: organizationId, repositoryId }}
                      search={{ workspace: organizationId, panel: 'integrations' }}
                    >
                      {m.view_line_group_binding()}
                    </Link>
                  ),
                },
              ]
            : []),
          ...(repositoryId && appointmentId
            ? [
                {
                  label: 'Demo Appointment',
                  link: (
                    <Link
                      to="/tools/calendar"
                      search={{
                        workspace: organizationId,
                        repository: repositoryId,
                        appointment: appointmentId,
                      }}
                    >
                      {m.open_demo_schedule()}
                    </Link>
                  ),
                },
              ]
            : []),
          {
            label: 'Demo Project',
            link: projectNumber ? (
              <Link
                to="/projects/$ownerId/$projectNumber"
                params={{ ownerId: organizationId, projectNumber }}
                search={{ workspace: organizationId }}
              >
                {m.open_project()}
              </Link>
            ) : (
              <Link
                to="/projects/$ownerId"
                params={{ ownerId: organizationId }}
                search={{ workspace: organizationId }}
              >
                {m.organization_projects()}
              </Link>
            ),
          },
        ]
      : []
  return <DemoPage resources={resources} />
}

export function PlaygroundJourneyRoute({
  section,
  organizationId,
  repositoryId,
  projectNumber,
  appointmentId,
}: {
  section: 'scenarios' | 'activity'
  organizationId?: string
  repositoryId?: string
  projectNumber?: string
  appointmentId?: string
}) {
  if (!organizationId || !repositoryId || !projectNumber)
    return <PlaygroundJourneyPage section={section} />

  const params = { ownerId: organizationId, repositoryId }
  const search = { workspace: organizationId }
  return (
    <PlaygroundJourneyPage
      section={section}
      repository={
        <Link to="/repositories/$ownerId/$repositoryId" params={params} search={search}>
          {section === 'scenarios' ? m.open_demo_repository() : m.view_issue_state()}
        </Link>
      }
      project={
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={{ ownerId: organizationId, projectNumber }}
          search={search}
        >
          {section === 'scenarios' ? m.open_demo_project() : m.view_project_inclusion_result()}
        </Link>
      }
      appointment={
        appointmentId && (
          <Link
            to="/tools/calendar"
            search={{ ...search, repository: repositoryId, appointment: appointmentId }}
          >
            {m.view_demo_schedule()}
          </Link>
        )
      }
      checkInOut={
        <Link to="/repositories/$ownerId/$repositoryId/activity" params={params} search={search}>
          {m.view_check_in_records()}
        </Link>
      }
      notifications={
        <Link to="/notifications" search={search}>
          {m.view_notification_inbox()}
        </Link>
      }
    />
  )
}
