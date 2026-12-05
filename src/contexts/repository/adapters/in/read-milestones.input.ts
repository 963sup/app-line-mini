import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const { subject, repositoryId } = resourceFields(input, ['subject', 'repositoryId'])
  const issueId =
    input && typeof input === 'object' && 'issueId' in input && input.issueId !== undefined
      ? resourceFields(input, ['issueId']).issueId
      : undefined
  return { subject, repositoryId, issueId }
}
