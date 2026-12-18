import { repositoryPath } from '../../../../contexts/repository/contracts/client'

export function workflowRoot(ownerId: string, repositoryId: string) {
  return '/api' + repositoryPath({ ownerId, repositoryId }) + '/actions'
}
