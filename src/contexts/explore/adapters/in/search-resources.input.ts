import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const { subject, term } = resourceFields(input, ['subject', 'term'])
  if (term.trim().length > 128) throw new Error('搜尋文字過長')
  const scope =
    input && typeof input === 'object' && 'ownerId' in input && input.ownerId !== undefined
      ? resourceFields(input, ['ownerId'])
      : {}
  return { subject, term: term.trim(), ...scope }
}
