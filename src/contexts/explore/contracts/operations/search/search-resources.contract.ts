import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
import { searchTermLimit } from '../../index.ts'
import { searchHit } from '../../resource-hit.ts'

function parseSearchResourcesInput(input: unknown) {
  const { subject, term } = resourceFields(input, ['subject', 'term'])
  if (term.trim().length > searchTermLimit) throw new Error('搜尋文字過長')
  const scope =
    input && typeof input === 'object' && 'ownerId' in input && input.ownerId !== undefined
      ? resourceFields(input, ['ownerId'])
      : {}
  return { subject, term: term.trim(), ...scope }
}

export const contract = {
  operationId: 'explore.resources.search',
  authentication: 'required',
  input: v.pipe(v.unknown(), v.transform(parseSearchResourcesInput)),
  output: v.union([
    v.object({ status: v.literal('ok'), hits: v.array(searchHit) }),
    v.object({ status: v.picklist(['unauthenticated', 'forbidden']) }),
  ]),
} as const satisfies OperationContract
