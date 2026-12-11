import { RepositoryContracts } from '../../features/contract'
import { RepositoryEvidencePicker } from '../../features/content/file'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryContractsPage({
  renderContract,
}: {
  renderContract: import('react').ComponentProps<typeof RepositoryContracts>['renderContract']
}) {
  const { subject, ownerId, repositoryId, canManage, archived } = useRepositoryPageContext()
  const scope = { subject, ownerId, repositoryId }
  return (
    <RepositoryContracts
      scope={scope}
      evidencePicker={
        canManage && !archived ? <RepositoryEvidencePicker scope={scope} /> : undefined
      }
      renderContract={renderContract}
    />
  )
}
