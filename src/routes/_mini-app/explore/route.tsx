import { createFileRoute } from '@tanstack/react-router'
import { ExplorePage } from '../../../app/pages/explore/explore-page'
import { renderResourceLink } from '../-resource-link'

export const Route = createFileRoute('/_mini-app/explore')({
  component: RoutePage,
})

function RoutePage() {
  const { workspace, team } = Route.useSearch()
  return <ExplorePage renderHit={(hit) => renderResourceLink(hit, { workspace, team })} />
}
