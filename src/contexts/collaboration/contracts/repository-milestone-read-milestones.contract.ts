import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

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

export const readMilestonesContract = {
  operationId: 'repository.milestone.list',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    repositoryId: resourceFieldSchema,
    issueId: v.optional(resourceFieldSchema),
  }),
  output: v.union([
    v.object({ status: v.literal('ok'), milestones: v.array(milestone) }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
