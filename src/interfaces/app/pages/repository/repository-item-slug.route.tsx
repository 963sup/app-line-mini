import { Navigate, createFileRoute, notFound, useLocation } from '@tanstack/react-router'
import { parseUsername } from '../../../../contexts/governance/contracts/organization-client.api'
import {
  parseResourceNumber,
  repositoryPathName,
} from '../../../../contexts/collaboration/contracts/repository-client.api'
import {
  itemLocation,
  publicItemLocation,
} from '../../layouts/mini-app/mini-app-resource-navigation.view'
import {
  repositoryDetail,
  repositoryLocation,
} from '../../layouts/repository/repository-navigation-entry.view'
import { SlugAddress } from '../../layouts/mini-app/mini-app-slug-navigation-entry.view'
import { NotFoundPage } from '../pages-not-found.page'

// Keep the published route ID. Its last segment can also identify a non-numbered repository detail.
export const Route = createFileRoute('/_mini-app/$username/$slug/$section/$number')({
  loader: ({ params }) => {
    const { username, slug, number: value } = params
    const section = params.section === 'pull' ? 'pulls' : params.section
    if (!parseUsername(username) || !repositoryPathName(slug)) throw notFound()
    if (section === 'issues' || section === 'discussions' || section === 'pulls') {
      const number = parseResourceNumber(value)
      if (number === undefined) throw notFound()
      return { section, number } as const
    }
    const detail = repositoryDetail(section, value)
    if (detail) return detail
    throw notFound()
  },
  component: ItemRoute,
})

function ItemRoute() {
  const { username, slug } = Route.useParams()
  const detail = Route.useLoaderData()
  const search = Route.useSearch()
  const hash = useLocation({ select: (location) => location.maskedLocation?.hash ?? location.hash })
  return (
    <SlugAddress
      notFound={<NotFoundPage announce />}
      username={username}
      slug={slug}
      collection="Repository"
      render={(address) => {
        const params = { ownerId: address.ownerId, repositoryId: address.id }
        const { section } = detail
        if ('number' in detail) {
          const target = itemLocation(detail.section, { ...params, number: detail.number })
          return (
            <Navigate
              replace
              {...target}
              search={{ workspace: undefined, team: undefined, ...target.search }}
              mask={{
                ...publicItemLocation(
                  address.username,
                  address.slug,
                  detail.section,
                  detail.number,
                ),
                unmaskOnReload: true,
              }}
            />
          )
        }
        const value = detail.value
        const options = {
          replace: true,
          ...repositoryLocation(address, section, value, search, hash),
        }
        switch (section) {
          case 'files':
            return (
              <Navigate
                {...options}
                to="/repositories/$ownerId/$repositoryId/content/files/$fileId"
                params={{ ...params, fileId: value }}
              />
            )
          case 'actions':
            return value === 'activity' ? (
              <Navigate
                {...options}
                to="/repositories/$ownerId/$repositoryId/actions/activity"
                params={params}
              />
            ) : (
              <Navigate
                {...options}
                to="/repositories/$ownerId/$repositoryId/actions/runs/$runId"
                params={{ ...params, runId: value }}
              />
            )
          case 'wiki':
            return (
              <Navigate
                {...options}
                to="/repositories/$ownerId/$repositoryId/wiki/$slug"
                params={{ ...params, slug: value }}
              />
            )
          case 'insights':
            return (
              <Navigate
                {...options}
                to="/repositories/$ownerId/$repositoryId/insights/$section"
                params={{ ...params, section: value }}
              />
            )
        }
      }}
    />
  )
}
