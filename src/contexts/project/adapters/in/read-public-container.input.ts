import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const { ownerId, number } = resourceFields(input, ['ownerId', 'number'])
  if (
    !/^[1-9]\d*$/.test(number) ||
    !Number.isSafeInteger(Number(number)) ||
    Number(number) > 2147483647
  )
    throw Error('無效專案編號')
  return { ownerId, number }
}
