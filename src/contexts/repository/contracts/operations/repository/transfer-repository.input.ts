import { resourceFields } from '../../../../../core/resource/input.ts'

export function parseTransferRepositoryInput(input: unknown) {
  return resourceFields(input, [
    'subject',
    'repositoryId',
    'sourceOwnerId',
    'destinationOwnerId',
    'requestId',
  ])
}
