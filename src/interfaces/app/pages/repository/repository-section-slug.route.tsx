import { repositoryPathName } from '../../../../contexts/collaboration/contracts/repository-client.api'
import { Navigate, createFileRoute, notFound } from '@tanstack/react-router'
import { parseUsername } from '../../../../contexts/governance/contracts/organization-client.api'
import {
  isRepositoryTab,
  repositoryLocation,
  repositoryTabs,
} from '../../layouts/repository/repository-navigation-entry.view'
import { SlugAddress } from '../../layouts/mini-app/mini-app-slug-navigation-entry.view'
import { NotFoundPage } from '../pages-not-found.page'

export const Route = createFileRoute('/_mini-app/$username/$slug/$section')({
  loader: ({ params }) => {
    const { username, slug, section } = params
    if (
      !parseUsername(username) ||
      !repositoryPathName(slug) ||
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
      notFound={<NotFoundPage announce />}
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
