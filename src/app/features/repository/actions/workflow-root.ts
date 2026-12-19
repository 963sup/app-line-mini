import { repositoryPath } from '../../../../contexts/collaboration/repository/contracts/client'

export function workflowRoot(ownerId: string, repositoryId: string) {
  return '/api' + repositoryPath({ ownerId, repositoryId }) + '/actions'
}
