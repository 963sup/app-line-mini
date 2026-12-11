import { resourceFields } from '../../../../../core/resource/input.ts'

export function parseReadContractsInput(input: unknown) {
  const scope = resourceFields(input, ['repositoryId', 'subject'])
  const contractId =
    input && typeof input === 'object' && 'contractId' in input ? input.contractId : undefined
  if (contractId === undefined) return scope
  if (typeof contractId !== 'string' || !/^[a-f0-9]{64}$/.test(contractId))
    throw new Error('無效合約識別')
  return { ...scope, contractId }
}
