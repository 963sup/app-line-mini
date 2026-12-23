import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { renderResourceLink } from '../../layouts/mini-app/mini-app-resource-navigation.view'
import type { ResourceView } from '../../../../contexts/governance/contracts/iam-client.api'
import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { lazy } from 'react'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

const BrowsePage = lazy(async () => ({
  default: (await import('./global-browse.page')).BrowsePage,
}))

const browseSections = {
  issues: msg.all_issues,
  repositories: msg.all_repositories,
  projects: msg.all_projects,
  discussions: msg.all_discussions,
} as const

export const Route = createFileRoute('/_mini-app/browse/$section')({
  validateSearch: (
    raw,
  ): Pick<ResourceView, 'state' | 'assigned'> & {
    destination?: 'wiki' | 'issues' | 'activity'
  } => ({
    destination:
      raw.destination === 'wiki' || raw.destination === 'issues' || raw.destination === 'activity'
        ? raw.destination
        : undefined,
    assigned: raw.assigned === true ? true : undefined,
    state: raw.state === 'open' || raw.state === 'closed' ? raw.state : undefined,
  }),
  beforeLoad: ({ params }) => {
    if (!isBrowseSection(params.section)) throw notFound()
    return { browseSection: params.section }
  },
  component: RoutePage,
})

function isBrowseSection(section: string): section is keyof typeof resourceSections {
  return Object.hasOwn(resourceSections, section)
}

const resourceSections = {
  issues: 'issue',
  repositories: 'repository',
  projects: 'project',
  discussions: 'discussion',
} as const

function RoutePage() {
  const { browseSection } = Route.useRouteContext()
  const { workspace, team, state, assigned, destination } = Route.useSearch()
  const navigate = Route.useNavigate()
  const kind = resourceSections[browseSection]
  const session = useMiniAppContext()
  if (!session) return null

  return (
    <BrowsePage
      title={browseSections[browseSection]()}
      view={{
        kind,
        ownerId: workspace && workspace !== session.account.id ? workspace : undefined,
        assigned: kind === 'issue' ? assigned : undefined,
        state: kind === 'issue' || kind === 'discussion' ? state : undefined,
      }}
      onView={({ state: nextState, assigned: nextAssigned }) =>
        void navigate({
          search: (previous) => ({ ...previous, state: nextState, assigned: nextAssigned }),
        })
      }
      renderHit={(hit) => {
        // Destination is navigation intent only; the repository page rechecks source access.
        if (hit.kind === 'repository' && destination) {
          const params = { ownerId: hit.ownerId, repositoryId: hit.id }
          const to =
            destination === 'wiki'
              ? '/repositories/$ownerId/$repositoryId/wiki'
              : destination === 'issues'
                ? '/repositories/$ownerId/$repositoryId/issues'
                : '/repositories/$ownerId/$repositoryId/actions/activity'
          return (
            <Link to={to} params={params}>
              {hit.title}
            </Link>
          )
        }
        return renderResourceLink(hit, { workspace, team })
      }}
    />
  )
}
