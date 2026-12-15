import { createFileRoute, Navigate, notFound } from '@tanstack/react-router'
import { parseSlug, parseUsername } from '../../../contexts/account/contracts/client'
import { SlugAddress } from '../account/slug-navigation'

export const Route = createFileRoute('/_mini-app/$username/teams/$slug')({
  beforeLoad: ({ params }) => {
    if (!parseUsername(params.username) || !parseSlug(params.slug)) throw notFound()
  },
  component: SlugRoute,
})
function SlugRoute() {
  return (
    <SlugAddress
      {...Route.useParams()}
      collection="Team"
      render={({ ownerId, id, username, slug }) => (
        <Navigate
          replace
          to="/organizations/$organizationId/teams/$teamId/{-$teamPage}"
          params={{ organizationId: ownerId, teamId: id, teamPage: undefined }}
          search={{ workspace: ownerId, team: undefined }}
          mask={{
            to: '/$username/teams/$slug',
            params: { username, slug },
            search: { workspace: undefined, team: undefined },
            hash: '',
            unmaskOnReload: true,
          }}
        />
      )}
    />
  )
}
