import { parseResourceNumber } from '../../../core/resource/resource-location.core.ts'
import { resourceFields } from '../../../core/resource/resource-input.core.ts'

export type IssueResource = { ownerId: string; repositoryId: string; issueNumber?: string }

export function parseIssueResource(resource: IssueResource) {
  const { ownerId, repositoryId } = resourceFields(resource, ['ownerId', 'repositoryId'])
  if (ownerId.includes('/') || repositoryId.includes('/')) throw new Error('無效的資源識別')
  const raw = resource.issueNumber
  const issueNumber = raw === undefined ? undefined : parseResourceNumber(raw)
  if (raw !== undefined && issueNumber === undefined) throw new Error('無效 Issue 編號')
  return { ownerId, repositoryId, issueNumber }
}
