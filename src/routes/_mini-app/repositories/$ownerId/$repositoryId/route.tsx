import * as m from '@/app/i18n/generated/messages.js'
import {
  trafficSections,
  type TrafficSection,
} from '../../../../../contexts/repository/contracts/client.ts'
import { GitFork } from 'lucide-react'
import { buttonVariants } from '@/shadcn/components/ui/button'
import { insightSections, insightSectionTitle } from './-insight-sections'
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
  ['Content', '/repositories/$ownerId/$repositoryId/content'],
  ['Contracts', '/repositories/$ownerId/$repositoryId/contracts'],
  ['Issues', '/repositories/$ownerId/$repositoryId/issues'],
  ['Pull requests', '/repositories/$ownerId/$repositoryId/pulls'],
  ['Discussions', '/repositories/$ownerId/$repositoryId/discussions'],
  ['Actions', '/repositories/$ownerId/$repositoryId/actions'],
  ['Projects', '/repositories/$ownerId/$repositoryId/projects'],
  ['Wiki', '/repositories/$ownerId/$repositoryId/wiki'],
  ['Insights', '/repositories/$ownerId/$repositoryId/pulse'],
] as const

const projectTools = [
  ['Views', '/repositories/$ownerId/$repositoryId/views'],
  ['Projects', '/repositories/$ownerId/$repositoryId/projects'],
  ['Milestones', '/repositories/$ownerId/$repositoryId/milestones'],
  ['Labels', '/repositories/$ownerId/$repositoryId/labels'],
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
    <nav aria-label="Repository project tools" className="page-subnav">
      {projectTools.map(([label, to]) => (
        <Link
          key={to}
          to={to}
          params={params}
          activeOptions={{ exact: true, includeSearch: false }}
        >
          {label}
        </Link>
      ))}
    </nav>
  ) : inInsights ? (
    <nav aria-label="Repository Insights" className="page-subnav">
      {Object.entries(insightSections)
        .filter(([section]) => section === 'pulse' || insightSectionTitle(section, params.ownerId))
        .map(([section, title]) => (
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
            {title}
          </Link>
        ))}
      {params.ownerId.startsWith('organization:') && (
        <Link
          to="/repositories/$ownerId/$repositoryId/insights/activity"
          params={params}
          activeOptions={{ exact: true, includeSearch: false }}
        >
          Activity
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
        <Link to="/" className="w-fit text-sm text-muted-foreground hover:underline">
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
          <GitFork aria-hidden="true" /> Fork
        </Link>
      }
      sectionNavigation={sectionNavigation}
      renderNavigation={(showSettings, ownerSettings) => (
        <nav aria-label="Repository" className="page-subnav">
          {tabs.map(([label, to]) => (
            <Link
              aria-current={
                (label === 'Projects' && inProjectTools) || (label === 'Insights' && inInsights)
                  ? 'page'
                  : undefined
              }
              key={to}
              to={to}
              params={params}
            >
              {label}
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
              Settings
            </Link>
          )}
        </nav>
      )}
    >
      <Outlet />
    </RepositoryLayout>
  )
}
