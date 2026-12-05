import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const { subject, repositoryId } = resourceFields(input, ['subject', 'repositoryId'])
  const number = input && typeof input === 'object' && 'number' in input ? input.number : undefined
  if (
    number !== undefined &&
    (typeof number !== 'number' || !Number.isSafeInteger(number) || number < 1)
  )
    throw new Error('無效討論編號')
  return { subject, repositoryId, number }
}
