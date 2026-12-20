import { createFileRoute, redirect } from '@tanstack/react-router'
import { useContext } from 'react'
import {
  RepositoryNavLink,
  RepositoryNavigation,
  repositoryLocation,
  repositoryTabs,
} from '../../../layouts/repository/repository-navigation-entry.view'
import {
  renderVersionRepository,
  versionSearch,
} from '../version-control/repository-version-navigation.view'
import { VersionsPage } from '../version-control/repository-versions.page'
import { RepositoryFilesPage } from './repository-files.page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/files/',
)({
  validateSearch: versionSearch,
  beforeLoad: ({ params, search, location }) => {
    if (/^(block|document)\./.test(location.hash))
      throw redirect({
        to: '/repositories/$ownerId/$repositoryId/content/documents',
        params,
        search,
        hash: location.hash,
        replace: true,
      })
  },
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { branch } = Route.useSearch()
  const names = useContext(RepositoryNavigation)
  const navigate = Route.useNavigate()
  return (
    <VersionsPage
      key={branch}
      section="files"
      selectedBranch={branch}
      renderRepository={renderVersionRepository}
      renderFiles={(target) => (
        <RepositoryFilesPage
          key={target?.branch}
          target={target}
          renderFile={(fileId, title) => (
            <RepositoryNavLink
              to="/repositories/$ownerId/$repositoryId/content/files/$fileId"
              params={{ ...params, fileId }}
            >
              {title}
            </RepositoryNavLink>
          )}
        />
      )}
      onDocumentSaved={(nextBranch, id) =>
        void navigate({
          to: repositoryTabs.documents,
          params,
          search: { branch: nextBranch },
          hash: 'document.' + id,
          mask: names
            ? repositoryLocation(
                names,
                'documents',
                undefined,
                { branch: nextBranch },
                'document.' + id,
              ).mask
            : undefined,
        })
      }
    />
  )
}
