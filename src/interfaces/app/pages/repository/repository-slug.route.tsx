import { loadNamedTitle } from '../../features/account/public-summary/account-public-summary.entry'
import { repositoryLocation } from '../../layouts/repository/repository-navigation-entry.view'
import { Navigate, createFileRoute, notFound, useLocation } from '@tanstack/react-router'
import { parseUsername } from '../../../../contexts/governance/contracts/organization-client.api'
import { repositoryPathName } from '../../../../contexts/collaboration/contracts/repository-client.api'
import { SlugAddress } from '../../layouts/mini-app/mini-app-slug-navigation-entry.view'
import { NotFoundPage } from '../pages-not-found.page'

export const Route = createFileRoute('/_mini-app/$username/$slug')({
  beforeLoad: ({ params }) => {
    if (!parseUsername(params.username) || !repositoryPathName(params.slug)) throw notFound()
  },
  loader: ({ params, abortController }) => loadNamedTitle(params, abortController.signal),
  component: SlugRoute,
})
function SlugRoute() {
  const hash = useLocation({ select: (location) => location.maskedLocation?.hash ?? location.hash })
  const search = Route.useSearch()
  return (
    <SlugAddress
      publicTitle={Route.useLoaderData()}
      {...Route.useParams()}
      notFound={<NotFoundPage announce />}
      collection="Repository"
      render={(address) => {
        const location = repositoryLocation(address, 'documents', undefined, search, hash)
        return (
          <Navigate
            replace
            to="/repositories/$ownerId/$repositoryId/content/documents"
            params={{ ownerId: address.ownerId, repositoryId: address.id }}
            {...location}
          />
        )
      }}
    />
  )
}
