import { resourceFields } from '../../../../../core/resource/input.ts'

export type IssueResource = { ownerId: string; repositoryId: string; issueNumber?: string }

export function parseIssueResource(resource: IssueResource) {
  const { ownerId, repositoryId } = resourceFields(resource, ['ownerId', 'repositoryId'])
  if (ownerId.includes('/') || repositoryId.includes('/')) throw new Error('無效的資源識別')
  const raw = resource.issueNumber
  const issueNumber = raw === undefined ? undefined : Number(raw)
  if (raw !== undefined && (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(issueNumber)))
    throw new Error('無效 Issue 編號')
  return { ownerId, repositoryId, issueNumber }
}
