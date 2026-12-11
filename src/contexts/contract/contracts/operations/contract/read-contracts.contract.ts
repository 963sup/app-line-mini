import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

const scope = { subject: id, repositoryId: id }
const contractId = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const failure = v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) })
const item = v.object({
  id: v.string(),
  name: v.string(),
  quantity: v.string(),
  unit: v.string(),
  priceMinor: v.number(),
  currency: v.string(),
  delivery: v.string(),
  acceptance: v.string(),
})
const baseline = v.object({
  title: v.string(),
  state: v.literal('active'),
  parties: v.tuple([v.string(), v.string()]),
  terms: v.string(),
  items: v.array(item),
  evidence: v.array(v.object({ fileId: v.string(), revisionId: v.string() })),
})
const listOutput = v.union([
  v.object({
    status: v.literal('ok'),
    history: v.optional(v.undefined()),
    traces: v.optional(v.undefined()),
    contracts: v.array(
      v.object({
        id: v.string(),
        version: v.number(),
        title: v.string(),
        state: v.literal('active'),
      }),
    ),
  }),
  failure,
])
const historyOutput = v.union([
  v.object({
    status: v.literal('ok'),
    contracts: v.optional(v.undefined()),
    history: v.array(v.object({ version: v.number(), baseline })),
    traces: v.array(
      v.object({
        itemId: v.string(),
        issueId: v.string(),
        issueNumber: v.number(),
        title: v.string(),
      }),
    ),
  }),
  failure,
])

const actions = {
  list: {
    operationId: 'contract.contract.list',
    input: v.object({ ...scope, contractId: v.optional(v.undefined()) }),
    output: listOutput,
  },
  history: {
    operationId: 'contract.contract.history',
    input: v.object({ ...scope, contractId }),
    output: historyOutput,
  },
}

export const contract = {
  authentication: 'required',
  actions,
  input: v.union([actions.list.input, actions.history.input]),
  outputFor(input: { contractId?: string }) {
    return input.contractId === undefined ? listOutput : historyOutput
  },
} as const
