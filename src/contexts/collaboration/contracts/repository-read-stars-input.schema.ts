import { resourceFields } from '../../../core/resource/resource-input.core.ts'

export function parseReadStarsInput(input: unknown): {
  subject: string
  repositoryId?: string
  profileId?: string
} {
  const who = resourceFields(input, ['subject'])
  return input && typeof input === 'object' && 'repositoryId' in input
    ? { ...who, ...resourceFields(input, ['repositoryId']) }
    : input && typeof input === 'object' && 'profileId' in input
      ? { ...who, ...resourceFields(input, ['profileId']) }
      : who
}
