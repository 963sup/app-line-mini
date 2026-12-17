import { lazy } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { renderResourceLink } from '../../layouts/mini-app/resource-navigation'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'

const ExplorePage = lazy(async () => ({
  default: (await import('./explore-page')).ExplorePage,
}))

export const Route = createFileRoute('/_mini-app/explore')({ component: RoutePage })

function RoutePage() {
  const { workspace, team } = Route.useSearch()
  const session = useMiniAppContext()
  if (!session) return null

  return <ExplorePage renderHit={(hit) => renderResourceLink(hit, { workspace, team })} />
}
