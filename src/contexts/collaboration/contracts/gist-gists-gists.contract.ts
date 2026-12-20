import * as v from 'valibot'
import { fields, inputs, schema } from './gist-gists-input.schema.ts'

const gist = v.object({ ...fields, id: v.string(), revision: v.number(), updatedAt: v.number() })
const failure = v.object({
  status: v.picklist(['unauthenticated', 'forbidden', 'not-found', 'conflict']),
  message: v.optional(v.string()),
})
const listOutput = v.union([
  v.object({ status: v.literal('ok'), owner: v.string(), name: v.string(), gists: v.array(gist) }),
  failure,
])
const writeOutput = v.union([v.object({ status: v.literal('ok'), id: v.string() }), failure])
const actions = {
  list: { operationId: 'account.gist.list', input: inputs.list, output: listOutput },
  create: { operationId: 'account.gist.create', input: inputs.create, output: writeOutput },
  edit: { operationId: 'account.gist.update', input: inputs.edit, output: writeOutput },
  delete: { operationId: 'account.gist.delete', input: inputs.delete, output: writeOutput },
} as const

export const gistsContract = {
  authentication: 'required',
  actions,
  input: schema,
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const
