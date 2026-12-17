import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

const label = v.object({
  id: v.string(),
  name: v.string(),
  description: v.string(),
  color: v.string(),
  version: v.number(),
  assigned: v.boolean(),
})

export const contract = {
  operationId: 'repository.label.list',
  authentication: 'required',
  input: v.object({
    subject: id,
    repositoryId: id,
    target: v.optional(v.object({ kind: v.picklist(['issue', 'discussion']), id })),
  }),
  output: v.union([
    v.object({ status: v.literal('ok'), labels: v.array(label) }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
