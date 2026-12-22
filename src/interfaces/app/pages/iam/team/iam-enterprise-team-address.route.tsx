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
      render={({ ownerId, id }) => (
        <Navigate
          replace
          to="/enterprises/$enterpriseId"
          params={{ enterpriseId: ownerId }}
          search={{ workspace: ownerId, section: 'teams', teamSettings: ownerId + '/' + id }}
        />
      )}
    />
  )
}
