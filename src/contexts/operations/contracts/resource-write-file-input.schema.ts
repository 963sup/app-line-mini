import { expectedActor, resourceFields } from '../../../core/resource/resource-input.core.ts'
import { maxFileBytes } from './resource-public.api.ts'

export function parseWriteFileInput(data: unknown) {
  if (!(data instanceof FormData)) throw new Error('請上傳檔案')
  const file = data.get('file')
  if (
    !(file instanceof File) ||
    !file.name ||
    file.name.length > 255 ||
    !file.size ||
    file.size > maxFileBytes
  )
    throw new Error('請上傳 4 MiB 以下的非空檔案')
  const input = Object.fromEntries(data)
  const { repositoryId, requestId, action } = resourceFields(input, [
    'repositoryId',
    'requestId',
    'action',
  ])
  const binding = expectedActor(input)
  if (action === 'create')
    return {
      ...binding,
      action: 'create' as const,
      repositoryId,
      requestId,
      file,
      ...resourceFields(input, ['title']),
    }
  const expectedVersion = 'expectedVersion' in input ? Number(input.expectedVersion) : undefined
  if (
    action !== 'revise' ||
    typeof expectedVersion !== 'number' ||
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 1
  )
    throw new Error('請提供有效的檔案版本')
  const { fileId } = resourceFields(input, ['fileId'])
  if (!/^[a-f0-9]{64}$/.test(fileId)) throw new Error('無效的檔案識別')
  return {
    ...binding,
    action: 'revise' as const,
    repositoryId,
    requestId,
    file,
    fileId,
    expectedVersion,
  }
}
