import { RepositoryNavLink } from './repository-navigation-entry.view'
import { repositoryTabs } from './repository-path.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { trafficSections } from '../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type { TrafficSection } from '../../../../contexts/collaboration/contracts/repository-client.api.ts'
import {
  BookOpen,
  ChartNoAxesCombined,
  ChevronDown,
  CircleDot,
  CirclePlay,
  FolderOpen,
  GitFork,
  GitPullRequest,
  MessagesSquare,
  PanelsTopLeft,
  Settings,
  ShieldCheck,
} from 'lucide-react'
import { buttonVariants } from '@/interfaces/shadcn/components/ui/button'
import { insightSections, isInsightSection } from './repository-insight-sections.model'
import { insightLabels } from './repository-insight-labels.model'
import {
  Outlet,
  createFileRoute,
  notFound,
  useMatchRoute,
  useRouterState,
} from '@tanstack/react-router'
import { RepositoryLayout } from './repository-main.layout'
import { readPublicRepository } from '../../features/repository/repository-public.entry'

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
  [m.content, repositoryTabs.documents, FolderOpen],
  [m.issues_nav, repositoryTabs.issues, CircleDot],
  [m.pull_requests_nav, repositoryTabs.pulls, GitPullRequest],
  [m.discussions, repositoryTabs.discussions, MessagesSquare],
  [m.actions_nav, repositoryTabs.actions, CirclePlay],
  [m.projects_nav, repositoryTabs.projects, PanelsTopLeft],
  [m.wiki_nav, repositoryTabs.wiki, BookOpen],
  [m.insights_nav, repositoryTabs.pulse, ChartNoAxesCombined],
  [m.security_nav, repositoryTabs.security, ShieldCheck],
] as const

const projectTools = [
  [m.views_nav, repositoryTabs.views],
  [m.projects_nav, repositoryTabs.projects],
  [m.milestones_nav, repositoryTabs.milestones],
  [m.labels_nav, repositoryTabs.labels],
] as const

function RoutePage() {
  const params = Route.useParams()
  const summary = Route.useLoaderData()
  const branch = useRouterState({
    select: ({ location }) => {
      const currentBranch = location.search.branch
      return typeof currentBranch === 'string' ? currentBranch : undefined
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
        <RepositoryNavLink
          key={to}
          to={to}
          params={params}
          activeOptions={{ exact: true, includeSearch: false }}
        >
          {label()}
        </RepositoryNavLink>
      ))}
    </nav>
  ) : inInsights ? (
    <nav aria-label={m.repository_insights_nav()} className="page-subnav">
      {insightSections
        .filter((section) => isInsightSection(section, params.ownerId))
        .map((section) => (
          <RepositoryNavLink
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
          </RepositoryNavLink>
        ))}
    </nav>
  ) : null

  return (
    <RepositoryLayout
      selectedBranch={branch}
      {...params}
      visit={{ key: path, section: visitSection }}
      publicTitle={summary.status === 'ok' ? summary.container.title : undefined}
      backLink={
        <RepositoryNavLink
          to="/home"
          className="w-fit text-sm text-muted-foreground hover:underline"
        >
          {m.back_home()}
        </RepositoryNavLink>
      }
      headerActions={
        <RepositoryNavLink
          to="/repositories/$ownerId/$repositoryId/fork"
          params={params}
          search={{ branch }}
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          <GitFork aria-hidden="true" />{' '}
          <span className="sr-only sm:not-sr-only">{m.fork_nav()}</span>
        </RepositoryNavLink>
      }
      sectionNavigation={sectionNavigation}
      renderNavigation={(showSettings) => (
        <nav key={path} aria-label={m.repository()} className="repo-nav">
          {tabs.map(([label, to, Icon]) => (
            <RepositoryNavLink
              aria-current={
                (to === repositoryTabs.documents && part === 'content') ||
                (to === repositoryTabs.projects && inProjectTools) ||
                (to === repositoryTabs.actions && part === 'actions') ||
                (to === repositoryTabs.pulse && inInsights)
                  ? 'page'
                  : undefined
              }
              key={to}
              search={to === repositoryTabs.documents ? { branch } : undefined}
              to={to}
              params={params}
            >
              <Icon aria-hidden />
              {label()}
            </RepositoryNavLink>
          ))}
          {showSettings && (
            <RepositoryNavLink to="/repositories/$ownerId/$repositoryId/settings" params={params}>
              <Settings aria-hidden />
              {m.settings()}
            </RepositoryNavLink>
          )}
          <details className="repo-more">
            <summary>
              {m.repo_more()} <ChevronDown aria-hidden />
            </summary>
            <div>
              {tabs.slice(2).map(([label, to, Icon]) => (
                <RepositoryNavLink key={to} to={to} params={params}>
                  <Icon aria-hidden />
                  {label()}
                </RepositoryNavLink>
              ))}
              {showSettings && (
                <RepositoryNavLink to={repositoryTabs.settings} params={params}>
                  <Settings aria-hidden />
                  {m.settings()}
                </RepositoryNavLink>
              )}
            </div>
          </details>
        </nav>
      )}
    >
      <Outlet />
    </RepositoryLayout>
  )
}
