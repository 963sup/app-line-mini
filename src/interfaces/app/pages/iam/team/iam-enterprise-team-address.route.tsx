import { Navigate, createFileRoute } from '@tanstack/react-router'
import { SlugAddress } from '../../../layouts/mini-app/mini-app-slug-navigation-entry.view'
import { NotFoundPage } from '../../pages-not-found.page'

export const Route = createFileRoute('/_mini-app/enterprises/$username/teams/$slug')({
  component: Page,
})
function Page() {
  return (
    <SlugAddress
      {...Route.useParams()}
      notFound={<NotFoundPage announce />}
      collection="EnterpriseTeam"
      render={({ ownerId, id, username, slug }) => (
        <Navigate
          replace
          to="/enterprises/$enterpriseId/teams/$teamId/$teamPage"
          params={{ enterpriseId: ownerId, teamId: id, teamPage: 'members' }}
          search={{ workspace: ownerId, team: undefined }}
          mask={{
            to: '/enterprises/$username/teams/$slug',
            params: { username, slug },
            search: { workspace: undefined, team: undefined },
            unmaskOnReload: true,
          }}
        />
      )}
    />
  )
}
