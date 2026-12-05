import { resourceFields } from '../../../../integrations/http/operation.ts'

export function parse(input: unknown) {
  const { subject, projectId, repositoryId, action } = resourceFields(input, [
    'subject',
    'projectId',
    'repositoryId',
    'action',
  ])
  if (action !== 'link' && action !== 'unlink') throw new Error('無效的導覽連結操作')
  return { subject, projectId, repositoryId, action } as const
}
