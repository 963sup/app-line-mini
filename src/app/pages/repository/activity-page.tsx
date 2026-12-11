import { RepositoryActivity } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryActivityPage() {
  const { ownerId, repositoryId, subject } = useRepositoryPageContext()
  if (!ownerId.startsWith('organization:'))
    return <p role="status">此功能適用於組織 Repository。</p>
  return (
    <RepositoryActivity
      key={ownerId + '/' + repositoryId}
      {...{ ownerId, repositoryId, subject }}
    />
  )
}
