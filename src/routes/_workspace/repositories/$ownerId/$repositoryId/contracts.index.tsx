import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryContracts } from '../../../../../contexts/contract/ui'
import { RepositoryEvidencePicker } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/contracts/')({
  component: Page,
})

function Page() {
  const { subject, ownerId, repositoryId, canManage, archived } = useRepositoryPage()
  const scope = { subject, repositoryId }
  return (
    <RepositoryContracts
      scope={scope}
      evidencePicker={
        canManage && !archived ? <RepositoryEvidencePicker scope={scope} /> : undefined
      }
      renderContract={(contractId, title) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/contracts/$contractId"
          params={{ ownerId, repositoryId, contractId }}
        >
          {title}
        </Link>
      )}
    />
  )
}
