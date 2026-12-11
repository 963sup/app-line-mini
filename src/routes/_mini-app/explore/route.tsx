import { createFileRoute, Link } from '@tanstack/react-router'
import { ExplorePage } from '../../../app/pages/explore/explore-page'
import { renderResourceLink } from '../-resource-link'

const tabs = [
  ['repositories', 'All repositories'],
  ['projects', 'All Projects'],
  ['issues', 'All issues'],
  ['discussions', 'All Discussions'],
] as const

export const Route = createFileRoute('/_mini-app/explore')({ component: RoutePage })

function RoutePage() {
  const { workspace, team } = Route.useSearch()
  return (
    <ExplorePage
      renderHit={(hit) => renderResourceLink(hit, { workspace, team })}
      navigation={
        <nav aria-label="資源檢視" className="page-subnav flex flex-wrap">
          {tabs.map(([section, label]) => (
            <Link
              key={section}
              to="/browse/$section"
              params={{ section }}
              search={{ workspace, team }}
            >
              {label}
            </Link>
          ))}
        </nav>
      }
    />
  )
}
