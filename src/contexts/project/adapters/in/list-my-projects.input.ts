import { isAccountId, organizationScope } from '../../../account/contracts/index.ts'

export function parse(input: unknown): { organizationId?: string; expectedSubject?: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
    Object.keys(input).some(key => key !== 'organizationId' && key !== 'expectedSubject'))
    throw new Error('無效的專案查詢')
  const scope = organizationScope(input)
  if (!('expectedSubject' in input)) return scope
  if (!isAccountId(input.expectedSubject)) throw new Error('無效的查詢身分')
  return { ...scope, expectedSubject: input.expectedSubject }
}
