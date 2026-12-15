import { repositoryLocation } from '../../layouts/repository/repository-navigation-entry'
import { createFileRoute, Navigate, notFound, useLocation } from '@tanstack/react-router'
import { parseSlug, parseUsername } from '../../../contexts/account/contracts/client'
import { SlugAddress } from '../account/slug-navigation'

export const Route = createFileRoute('/_mini-app/$username/$slug')({
  beforeLoad: ({ params }) => {
    if (!parseUsername(params.username) || !parseSlug(params.slug)) throw notFound()
  },
  component: SlugRoute,
})
function SlugRoute() {
  const hash = useLocation({ select: (location) => location.maskedLocation?.hash ?? location.hash })
  const search = Route.useSearch()
  return (
    <SlugAddress
      {...Route.useParams()}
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
