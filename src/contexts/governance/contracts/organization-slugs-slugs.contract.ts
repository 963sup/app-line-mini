import * as v from 'valibot'
import { inputs, schema } from './organization-slugs-input.schema.ts'

const output = v.union([
  v.object({
    status: v.literal('ok'),
    username: v.string(),
    ownerId: v.string(),
    id: v.string(),
    generation: v.string(),
    slug: v.nullable(v.string()),
    version: v.number(),
  }),
  v.object({
    status: v.picklist([
      'unauthenticated',
      'forbidden',
      'not-found',
      'invalid',
      'conflict',
      'unassigned',
    ]),
    message: v.optional(v.string()),
  }),
])
const actions = {
  read: { operationId: 'account.slug.read', input: inputs.read, output },
  change: { operationId: 'account.slug.change', input: inputs.change, output },
  resolve: { operationId: 'account.slug.resolve', input: inputs.resolve, output },
} as const
export const slugsContract = {
  authentication: 'required',
  actions,
  input: schema,
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const
