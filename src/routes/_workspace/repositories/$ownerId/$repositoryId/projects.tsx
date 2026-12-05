import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryProjectLinks } from '../../../../../contexts/project/ui'
import { useRepositoryPage } from './-repository-context'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/projects')({
  component: Page,
})
function Page() {
  const { ownerId, subject, repositoryId, canManage, archived } = useRepositoryPage()
  return (
    <>
      <nav aria-label="Repository project tools" className="mb-4 flex gap-3">
        <Link to="/repositories/$ownerId/$repositoryId/labels" params={{ ownerId, repositoryId }}>
          Labels
        </Link>
        <Link
          to="/repositories/$ownerId/$repositoryId/milestones"
          params={{ ownerId, repositoryId }}
        >
          Milestones
        </Link>
      </nav>
      <RepositoryProjectLinks
        key={repositoryId}
        ownerId={ownerId}
        subject={subject}
        repositoryId={repositoryId}
        canEdit={canManage && !archived}
        renderLink={(number, title) => (
          <Link
            to="/projects/$ownerId/$projectNumber"
            params={{ ownerId, projectNumber: String(number) }}
          >
            {title}
          </Link>
        )}
      />
    </>
  )
}
