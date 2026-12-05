import { resourceFields } from '../../../../integrations/http/operation.ts'

export function parse(input: unknown) {
  const { repositoryId, subject } = resourceFields(input, ['repositoryId', 'subject'])
  const documentId =
    input && typeof input === 'object' && 'documentId' in input ? input.documentId : undefined
  if (documentId === undefined) return { repositoryId, subject }
  if (typeof documentId !== 'string' || !/^[a-f0-9]{64}$/.test(documentId))
    throw new Error('無效的文件識別')
  return { repositoryId, subject, documentId }
}
