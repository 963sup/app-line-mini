import { ContractItemTraces } from '../../widgets/contract-trace'
import { RepositoryContracts } from '../../features/contract'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function ContractDetailPage({
  contractId,
  renderIssue,
  renderEvidence,
  backLink,
}: { contractId: string } & {
  renderIssue: import('react').ComponentProps<typeof ContractItemTraces>['renderIssue']
  renderEvidence: import('react').ComponentProps<typeof RepositoryContracts>['renderEvidence']
  backLink: import('react').ReactNode
}) {
  const { subject, ownerId, repositoryId, canManage, archived } = useRepositoryPageContext()
  return (
    <>
      {backLink}
      <RepositoryContracts
        scope={{ subject, ownerId, repositoryId }}
        contractId={contractId}
        renderItemTraces={({ contractId, itemId, traces }) => (
          <ContractItemTraces
            subject={subject}
            ownerId={ownerId}
            repositoryId={repositoryId}
            contractId={contractId}
            itemId={itemId}
            traces={traces}
            canEdit={canManage && !archived}
            renderIssue={renderIssue}
          />
        )}
        renderEvidence={renderEvidence}
      />
    </>
  )
}
