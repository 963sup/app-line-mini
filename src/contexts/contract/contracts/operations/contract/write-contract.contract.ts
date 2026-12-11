import * as v from 'valibot'
import {
  resourceFieldSchema as id,
  parsedResourceInput,
} from '../../../../../core/resource/input.ts'
import { parseWriteContractInput } from './write-contract.input.ts'

const contractId = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const scope = { repositoryId: id, requestId: id, fileId: contractId, revisionId: contractId }
const item = v.object({
  name: id,
  quantity: id,
  unit: id,
  priceMinor: id,
  currency: id,
  delivery: id,
  acceptance: id,
})
const flatItem = {
  name: v.optional(id),
  quantity: v.optional(id),
  unit: v.optional(id),
  priceMinor: v.optional(id),
  currency: v.optional(id),
  delivery: v.optional(id),
  acceptance: v.optional(id),
}
const output = v.union([
  v.object({ status: v.literal('ok'), contractId: v.string(), version: v.number() }),
  v.object({
    status: v.picklist([
      'invalid',
      'invalid-evidence',
      'forbidden',
      'conflict',
      'not-found',
      'unauthenticated',
    ]),
  }),
])

const actions = {
  create: {
    operationId: 'contract.contract.create',
    input: parsedResourceInput(
      {
        ...scope,
        ...flatItem,
        items: v.optional(v.array(item)),
        contractId: v.optional(v.undefined()),
        title: id,
        partyA: id,
        partyB: id,
        terms: id,
      },
      parseWriteContractInput,
    ),
  },
  revise: {
    operationId: 'contract.contract.appendItems',
    input: parsedResourceInput(
      {
        ...scope,
        ...flatItem,
        items: v.optional(v.array(item)),
        contractId,
        expectedVersion: v.number(),
      },
      parseWriteContractInput,
    ),
  },
}

export const contract = {
  authentication: 'required',
  actions,
  input: v.union([actions.create.input, actions.revise.input]),
  output: output,
} as const
