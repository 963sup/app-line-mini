import { Navigate, createFileRoute } from '@tanstack/react-router'
import { SlugAddress } from '../account/iam-slug-navigation.view'

export const Route = createFileRoute('/_mini-app/enterprises/$username/teams/$slug')({
  component: Page,
})
function Page() {
  return (
    <SlugAddress
      {...Route.useParams()}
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
