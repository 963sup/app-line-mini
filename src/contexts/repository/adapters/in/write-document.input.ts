import { resourceFields } from '../../../../integrations/http/operation.ts'
import { maxDocumentBytes } from '../../domain/document/document.ts'

export function parse(data: unknown) {
  if (!(data instanceof FormData)) throw new Error('請上傳文件')
  const file = data.get('file')
  if (
    !(file instanceof File) ||
    !file.name ||
    file.name.length > 255 ||
    !file.size ||
    file.size > maxDocumentBytes
  )
    throw new Error('請上傳 4 MiB 以下的非空檔案')
  const input = Object.fromEntries(data)
  const { repositoryId, requestId, action } = resourceFields(input, [
    'repositoryId',
    'requestId',
    'action',
  ])
  if (action === 'create')
    return {
      action: 'create' as const,
      repositoryId,
      requestId,
      file,
      ...resourceFields(input, ['title']),
    }
  const expectedVersion =
    input && typeof input === 'object' && 'expectedVersion' in input
      ? Number(input.expectedVersion)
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
  return { action: 'revise' as const, repositoryId, requestId, file, documentId, expectedVersion }
}
