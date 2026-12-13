import * as msg from '@/app/i18n/generated/messages.js'
import { renderResourceLink } from '../../-resource-link'
import type { ResourceView } from '../../../../contexts/explore/contracts/client'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { lazy } from 'react'

const BrowsePage = lazy(async () => ({
  default: (await import('../../../../app/pages/global/browse-page')).BrowsePage,
}))

const browseSections = {
  issues: msg.all_issues,
  repositories: msg.all_repositories,
  projects: msg.all_projects,
  discussions: msg.all_discussions,
} as const

export const Route = createFileRoute('/_mini-app/browse/$section')({
  validateSearch: (raw): Pick<ResourceView, 'state' | 'assigned'> => ({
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
  const { workspace, team, state, assigned } = Route.useSearch()
  const navigate = Route.useNavigate()
  const kind = resourceSections[browseSection]
  return (
    <BrowsePage
      title={browseSections[browseSection]()}
      view={{
        kind,
        assigned: kind === 'issue' ? assigned : undefined,
        state: kind === 'issue' || kind === 'discussion' ? state : undefined,
      }}
      onView={({ state, assigned }) =>
        void navigate({ search: (previous) => ({ ...previous, state, assigned }) })
      }
      renderHit={(hit) => renderResourceLink(hit, { workspace, team })}
    />
  )
}
