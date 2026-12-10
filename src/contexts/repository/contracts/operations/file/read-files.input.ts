import { resourceFields } from '../../../../../core/resource/input.ts'

export function parseReadFilesInput(input: unknown) {
  const { repositoryId, subject } = resourceFields(input, ['repositoryId', 'subject'])
  const fileId = input && typeof input === 'object' && 'fileId' in input ? input.fileId : undefined
  if (fileId === undefined) return { repositoryId, subject }
  if (typeof fileId !== 'string' || !/^[a-f0-9]{64}$/.test(fileId))
    throw new Error('無效的檔案識別')
  return { repositoryId, subject, fileId }
}
