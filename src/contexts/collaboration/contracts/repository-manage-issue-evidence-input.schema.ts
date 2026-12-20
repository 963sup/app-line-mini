import { resourceFields } from '../../../core/resource/resource-input.core.ts'

export function parseManageIssueEvidenceInput(input: unknown) {
  const { subject, repositoryId, issueId, fileId, revisionId, action } = resourceFields(input, [
    'subject',
    'repositoryId',
    'issueId',
    'fileId',
    'revisionId',
    'action',
  ])
  if (action !== 'link' && action !== 'unlink') throw new Error('無效的證據操作')
  return { subject, repositoryId, issueId, fileId, revisionId, action } as const
}
