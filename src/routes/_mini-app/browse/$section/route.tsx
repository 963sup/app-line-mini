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
  beforeLoad: ({ params }) => {
    if (!isBrowseSection(params.section)) throw notFound()
    return { browseSection: params.section }
  },
  component: RoutePage,
})

function isBrowseSection(section: string): section is keyof typeof browseSections {
  return Object.hasOwn(browseSections, section)
}

function RoutePage() {
  const { browseSection } = Route.useRouteContext()
  const repositoryTarget =
    browseSection === 'issues'
      ? '/repositories/$ownerId/$repositoryId/issues'
      : browseSection === 'discussions'
        ? '/repositories/$ownerId/$repositoryId/discussions'
        : '/repositories/$ownerId/$repositoryId'
  return (
    <BrowsePage
      section={browseSection}
      title={browseSections[browseSection]}
      links={{
        repository: (ownerId, repositoryId, name) => (
          <Link to={repositoryTarget} params={{ ownerId, repositoryId }}>
            {name}
          </Link>
        ),
        project: (ownerId, number, title) => (
          <Link
            to="/projects/$ownerId/$projectNumber"
            params={{ ownerId, projectNumber: String(number) }}
          >
            {title}
          </Link>
        ),
        notice: ({ ownerId, repositoryId, number, title }) => (
          <Link
            to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
            params={{ ownerId, repositoryId, issueNumber: String(number) }}
          >
            #{number} {title}
          </Link>
        ),
      }}
    />
  )
}
