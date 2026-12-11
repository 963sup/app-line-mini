import { renderResourceLink } from '../../-resource-link'
import type { ResourceView } from '../../../../contexts/explore/contracts/client'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { lazy } from 'react'

const BrowsePage = lazy(async () => ({
  default: (await import('../../../../app/pages/workspace/browse-page')).BrowsePage,
}))

const browseSections = {
  feed: 'Feed',
  issues: 'All issues',
  repositories: 'All repositories',
  projects: 'All Projects',
  discussions: 'All Discussions',
} as const

export const Route = createFileRoute('/_mini-app/browse/$section')({
  validateSearch: (raw): Pick<ResourceView, 'ownerId' | 'assigned'> => ({
    ownerId:
      typeof raw.ownerId === 'string' && raw.ownerId.trim() && raw.ownerId.length <= 512
        ? raw.ownerId
        : undefined,
    assigned: raw.assigned === true ? true : undefined,
  }),
  beforeLoad: ({ params }) => {
    if (!isBrowseSection(params.section)) throw notFound()
    return { browseSection: params.section }
  },
  component: RoutePage,
})

function isBrowseSection(section: string): section is keyof typeof browseSections {
  return Object.hasOwn(browseSections, section)
}

const resourceSections = {
  issues: 'issue',
  repositories: 'repository',
  projects: 'project',
  discussions: 'discussion',
} as const

const sectionsByKind = {
  issue: 'issues',
  repository: 'repositories',
  project: 'projects',
  discussion: 'discussions',
} as const

function RoutePage() {
  const { browseSection } = Route.useRouteContext()
  const { workspace, team, ownerId, assigned } = Route.useSearch()
  const navigate = Route.useNavigate()
  const kind = browseSection === 'feed' ? undefined : resourceSections[browseSection]
  return (
    <BrowsePage
      title={browseSections[browseSection]}
      view={kind ? { kind, ownerId, assigned: kind === 'issue' ? assigned : undefined } : undefined}
      onView={(view) =>
        void navigate({
          to: '/browse/$section',
          params: { section: sectionsByKind[view.kind] },
          search: { workspace, team, ownerId: view.ownerId, assigned: view.assigned },
        })
      }
      renderHit={(hit) => renderResourceLink(hit, { workspace, team })}
      renderNotice={({ ownerId, repositoryId, number, title }) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
          params={{ ownerId, repositoryId, issueNumber: String(number) }}
        >
          #{number} {title}
        </Link>
      )}
    />
  )
}
