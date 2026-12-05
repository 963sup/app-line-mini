import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown): { subject: string; repositoryId?: string } {
  const who = resourceFields(input, ['subject'])
  return input && typeof input === 'object' && 'repositoryId' in input
    ? { ...who, ...resourceFields(input, ['repositoryId']) }
    : who
}
