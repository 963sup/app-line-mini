import * as m from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryFilesPage } from '../../../../../../../app/pages/repository/files-page'
import { VersionsPage } from '../../../../../../../app/pages/repository/versions-page'
import {
  renderVersionRepository,
  versionNavigation,
  versionSearch,
} from '../../-version-navigation'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/files/',
)({
  validateSearch: versionSearch,
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { branch } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <>
      <VersionsPage
        section="content"
        selectedBranch={branch}
        onBranchChange={(branch) =>
          void navigate({ search: (previous) => ({ ...previous, branch }) })
        }
        renderRepository={renderVersionRepository}
        renderNavigation={versionNavigation(params)}
      />
      <section aria-label="Uploaded files" className="grid gap-2 border-t pt-4">
        <p className="text-xs text-muted-foreground">{m.uploaded_file_versions_description()}</p>
        <RepositoryFilesPage
          renderFile={(fileId, title) => (
            <Link
              to="/repositories/$ownerId/$repositoryId/content/files/$fileId"
              params={{ ...params, fileId }}
            >
              {title}
            </Link>
          )}
        />
      </section>
    </>
  )
}
