import * as m from '@/app/i18n/generated/messages.js'
import {
  trafficSections,
  type TrafficSection,
} from '../../../../../contexts/repository/contracts/client.ts'
import { isOrganizationId } from '../../../../../contexts/account/contracts/client'
import { GitFork } from 'lucide-react'
import { buttonVariants } from '@/shadcn/components/ui/button'
import { insightSections, isInsightSection } from './-insight-sections'
import { insightLabels } from './-insight-labels'
import {
  createFileRoute,
  Link,
  notFound,
  Outlet,
  useMatchRoute,
  useRouterState,
} from '@tanstack/react-router'
import { RepositoryLayout } from '../../../../../app/layouts/repository/repository-layout'
import { run as readPublicRepository } from '../../../../functions/repository/repository/read-public-container.functions'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId')({
  beforeLoad: ({ params }) => {
    if (
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(params.repositoryId) ||
      !params.ownerId.trim() ||
      params.ownerId.length > 512
    )
      throw notFound()
  },
  loader: ({ params, abortController }) => {
    return readPublicRepository({
      data: { ownerId: params.ownerId, id: params.repositoryId },
      signal: abortController.signal,
    })
  },
  component: RoutePage,
})

const tabs = [
  [m.content, '/repositories/$ownerId/$repositoryId/content'],
  [m.contracts_nav, '/repositories/$ownerId/$repositoryId/contracts'],
  [m.issues_nav, '/repositories/$ownerId/$repositoryId/issues'],
  [m.pull_requests_nav, '/repositories/$ownerId/$repositoryId/pulls'],
  [m.discussions, '/repositories/$ownerId/$repositoryId/discussions'],
  [m.actions_nav, '/repositories/$ownerId/$repositoryId/actions'],
  [m.projects_nav, '/repositories/$ownerId/$repositoryId/projects'],
  [m.wiki_nav, '/repositories/$ownerId/$repositoryId/wiki'],
  [m.insights_nav, '/repositories/$ownerId/$repositoryId/pulse'],
] as const

const projectTools = [
  [m.views_nav, '/repositories/$ownerId/$repositoryId/views'],
  [m.projects_nav, '/repositories/$ownerId/$repositoryId/projects'],
  [m.milestones_nav, '/repositories/$ownerId/$repositoryId/milestones'],
  [m.labels_nav, '/repositories/$ownerId/$repositoryId/labels'],
] as const

function RoutePage() {
  const params = Route.useParams()
  const summary = Route.useLoaderData()
  const branch = useRouterState({
    select: ({ location }) => {
      const branch = location.search.branch
      return typeof branch === 'string' ? branch : undefined
    },
  })
  const path = useRouterState({ select: ({ location }) => location.pathname })
  const part = path.split('/')[4] ?? 'content'
  const visitSection: TrafficSection =
    part === 'pulse' ? 'insights' : (trafficSections.find((section) => section === part) ?? 'other')
  const match = useMatchRoute()
  const pending = useRouterState({ select: ({ status }) => status === 'pending' })
  const matchOptions = { params, pending, includeSearch: false }
  const inProjectTools = projectTools.some(([, to]) => match({ to, ...matchOptions }))
  const inInsights =
    match({ to: '/repositories/$ownerId/$repositoryId/pulse', ...matchOptions }) ||
    match({ to: '/repositories/$ownerId/$repositoryId/insights', ...matchOptions, fuzzy: true })
  const sectionNavigation = inProjectTools ? (
    <nav aria-label={m.repository_project_tools_nav()} className="page-subnav">
      {projectTools.map(([label, to]) => (
        <Link
          key={to}
          to={to}
          params={params}
          activeOptions={{ exact: true, includeSearch: false }}
        >
          {label()}
        </Link>
      ))}
    </nav>
  ) : inInsights ? (
    <nav aria-label={m.repository_insights_nav()} className="page-subnav">
      {insightSections
        .filter((section) => isInsightSection(section, params.ownerId))
        .map((section) => (
          <Link
            key={section}
            {...(section === 'pulse'
              ? { to: '/repositories/$ownerId/$repositoryId/pulse' as const, params }
              : {
                  to: '/repositories/$ownerId/$repositoryId/insights/$section' as const,
                  params: { ...params, section },
                })}
            activeOptions={{ exact: true, includeSearch: false }}
          >
            {insightLabels[section]()}
          </Link>
        ))}
      {isOrganizationId(params.ownerId) && (
        <Link
          to="/repositories/$ownerId/$repositoryId/insights/activity"
          params={params}
          activeOptions={{ exact: true, includeSearch: false }}
        >
          {m.activity_nav()}
        </Link>
      )}
    </nav>
  ) : null

  return (
    <RepositoryLayout
      {...params}
      visit={{ key: path, section: visitSection }}
      publicTitle={summary.status === 'ok' ? summary.container.title : undefined}
      backLink={
        <Link to="/home" className="w-fit text-sm text-muted-foreground hover:underline">
          {m.back_home()}
        </Link>
      }
      headerActions={
        <Link
          to="/repositories/$ownerId/$repositoryId/fork"
          params={params}
          search={{ branch }}
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          <GitFork aria-hidden="true" /> {m.fork_nav()}
        </Link>
      }
      sectionNavigation={sectionNavigation}
      renderNavigation={(showSettings, ownerSettings) => (
        <nav aria-label={m.repository()} className="page-subnav">
          {tabs.map(([label, to]) => (
            <Link
              aria-current={
                (to === '/repositories/$ownerId/$repositoryId/projects' && inProjectTools) ||
                (to === '/repositories/$ownerId/$repositoryId/pulse' && inInsights)
                  ? 'page'
                  : undefined
              }
              key={to}
              to={to}
              params={params}
            >
              {label()}
            </Link>
          ))}
          {ownerSettings && (
            <Link
              to="/tools/calendar"
              search={{
                workspace: params.ownerId,
                team: undefined,
                repository: params.repositoryId,
              }}
            >
              {m.calendar()}
            </Link>
          )}
          {showSettings && (
            <Link to="/repositories/$ownerId/$repositoryId/settings" params={params}>
              {m.settings()}
            </Link>
          )}
        </nav>
      )}
    >
      <Outlet />
    </RepositoryLayout>
  )
}
