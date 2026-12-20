import { Navigate } from '@tanstack/react-router'
import { SlugAddress } from '../account/iam-slug-navigation.view'

export function TeamAddress(params: { username: string; slug: string }) {
  return (
    <SlugAddress
      {...params}
      collection="Team"
      render={({ ownerId, id, username, slug }) => (
        <Navigate
          replace
          to="/organizations/$organizationId/teams/$teamId/{-$teamPage}"
          params={{ organizationId: ownerId, teamId: id, teamPage: undefined }}
          search={{ workspace: ownerId, team: undefined }}
          mask={{
            to: '/orgs/$username/teams/$slug',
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
