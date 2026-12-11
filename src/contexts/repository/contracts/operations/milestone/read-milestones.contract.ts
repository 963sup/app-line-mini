import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

const milestone = v.object({
  id: v.string(),
  number: v.number(),
  title: v.string(),
  description: v.string(),
  dueOn: v.nullable(v.string()),
  state: v.picklist(['open', 'closed']),
  version: v.number(),
  assigned: v.boolean(),
})

export const contract = {
  operationId: 'repository.milestone.list',
  authentication: 'required',
  input: v.object({ subject: id, repositoryId: id, issueId: v.optional(id) }),
  output: v.union([
    v.object({ status: v.literal('ok'), milestones: v.array(milestone) }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
