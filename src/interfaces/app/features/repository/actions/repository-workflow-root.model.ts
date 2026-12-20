import { repositoryPath } from '../../../../../contexts/collaboration/contracts/repository-client.api'

export function workflowRoot(ownerId: string, repositoryId: string) {
  return '/api' + repositoryPath({ ownerId, repositoryId }) + '/actions'
}
