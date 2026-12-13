import * as m from '@/app/i18n/generated/messages.js'
import { isOrganizationId } from '../../../contexts/account/contracts/client'
import { RepositoryActivity } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryActivityPage() {
  const { ownerId, repositoryId, subject } = useRepositoryPageContext()
  if (!isOrganizationId(ownerId)) return <p role="status">{m.organization_repository_only()}</p>
  return (
    <RepositoryActivity
      key={ownerId + '/' + repositoryId}
      {...{ ownerId, repositoryId, subject }}
    />
  )
}
