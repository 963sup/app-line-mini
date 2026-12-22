import { repositoryApiRoot } from '../sources/repository-api-root.model'

export async function workflowRoot(subject: string, ownerId: string, repositoryId: string) {
  return (await repositoryApiRoot(subject, ownerId, repositoryId)) + '/actions'
}
