import { parseSlug } from '../../../../contexts/collaboration/contracts/repository-client.api'
import { Navigate, createFileRoute, notFound } from '@tanstack/react-router'
import { parseUsername } from '../../../../contexts/governance/contracts/organization-client.api'
import {
  isRepositoryTab,
  repositoryLocation,
  repositoryTabs,
} from '../../layouts/repository/repository-navigation-entry.view'
import { SlugAddress } from '../iam/account/iam-slug-navigation.view'

export const Route = createFileRoute('/_mini-app/$username/$slug/$section')({
  loader: ({ params }) => {
    const { username, slug, section } = params
    if (
      !parseUsername(username) ||
      !parseSlug(slug) ||
      !isRepositoryTab(section) ||
      section === 'documents'
    )
      throw notFound()
    return section
  },
  component: SectionRoute,
})
function SectionRoute() {
  const { username, slug } = Route.useParams()
  const section = Route.useLoaderData()
  const search = Route.useSearch()
  return (
    <SlugAddress
      collection="Repository"
      username={username}
      slug={slug}
      render={(address) => {
        const location = repositoryLocation(address, section, undefined, search, '')
        return (
          <Navigate
            replace
            to={repositoryTabs[section]}
            params={{ ownerId: address.ownerId, repositoryId: address.id }}
            {...location}
          />
        )
      }}
    />
  )
}
