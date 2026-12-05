import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const { subject, repositoryId, issueId, documentId, revisionId, action } = resourceFields(input, [
    'subject',
    'repositoryId',
    'issueId',
    'documentId',
    'revisionId',
    'action',
  ])
  if (action !== 'link' && action !== 'unlink') throw new Error('無效的證據操作')
  return { subject, repositoryId, issueId, documentId, revisionId, action } as const
}
