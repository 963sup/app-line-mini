import { createFileRoute, redirect } from '@tanstack/react-router'
import { useContext } from 'react'
import {
  RepositoryNavLink,
  RepositoryNavigation,
  repositoryLocation,
  repositoryTabs,
} from '../../../layouts/repository/repository-navigation-entry.view'
import { versionSearch } from '../version-control/repository-version-navigation.view'
import { VersionsPage } from '../version-control/repository-versions.page'
import type { ComponentProps } from 'react'
import { RepositoryFileWorkspace } from '../../../features/resource/file/resource-file.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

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
      renderFiles={(target) => (
        <RepositoryFileContent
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

function RepositoryFileContent({
  target,
  renderFile,
}: {
  target: ComponentProps<typeof RepositoryFileWorkspace>['target']
  renderFile: ComponentProps<typeof RepositoryFileWorkspace>['renderFile']
}) {
  const { subject, ownerId, repositoryId, canWrite } = useRepositoryPageContext()
  return (
    <RepositoryFileWorkspace
      key={JSON.stringify([subject, repositoryId])}
      target={target}
      ownerId={ownerId}
      scope={{ subject, repositoryId }}
      canWrite={canWrite}
      renderFile={renderFile}
    />
  )
}
