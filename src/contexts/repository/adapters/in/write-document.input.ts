import { resourceFields } from '../../../../integrations/http/operation.ts'
import { validDocumentContent, type DocumentWrite } from '../../domain/document/document.ts'

export function parse(input: unknown): DocumentWrite & { repositoryId: string } {
  const { repositoryId, requestId, action } = resourceFields(input, [
    'repositoryId',
    'requestId',
    'action',
  ])
  const content =
    input && typeof input === 'object' && 'content' in input ? input.content : undefined
  if (!validDocumentContent(content)) throw new Error('請提供不超過 65,536 個字元的文件內容')
  if (action === 'create')
    return { action, repositoryId, requestId, content, ...resourceFields(input, ['title']) }
  const expectedVersion =
    input && typeof input === 'object' && 'expectedVersion' in input
      ? input.expectedVersion
      : undefined
  if (
    action !== 'revise' ||
    typeof expectedVersion !== 'number' ||
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 1
  )
    throw new Error('請提供有效的文件版本')
  const { documentId } = resourceFields(input, ['documentId'])
  if (!/^[a-f0-9]{64}$/.test(documentId)) throw new Error('無效的文件識別')
  return { action, repositoryId, requestId, content, documentId, expectedVersion }
}
