import { lazy } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { renderResourceLink } from '../-resource-link'

const ExplorePage = lazy(async () => ({
  default: (await import('../../../app/pages/explore/explore-page')).ExplorePage,
}))

export const Route = createFileRoute('/_mini-app/explore')({ component: RoutePage })

function RoutePage() {
  const { workspace, team } = Route.useSearch()
  return <ExplorePage renderHit={(hit) => renderResourceLink(hit, { workspace, team })} />
}
