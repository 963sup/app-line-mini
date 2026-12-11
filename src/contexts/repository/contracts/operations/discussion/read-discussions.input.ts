import { resourceFields } from '../../../../../core/resource/input.ts'
export function parseReadDiscussionsInput(input: unknown) {
  const { subject, repositoryId } = resourceFields(input, ['subject', 'repositoryId'])
  const number = input && typeof input === 'object' && 'number' in input ? input.number : undefined
  if (
    number !== undefined &&
    (typeof number !== 'number' || !Number.isSafeInteger(number) || number < 1)
  )
    throw new Error('無效討論編號')
  return { subject, repositoryId, number }
}
