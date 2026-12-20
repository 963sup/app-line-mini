import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

const name = v.pipe(resourceFieldSchema, v.trim(), v.maxLength(80))
const output = v.object({ status: v.picklist(['ok', 'not-found', 'forbidden', 'unauthenticated']) })

const actions = {
  create: {
    operationId: 'repository.starList.create',
    input: v.object({
      subject: resourceFieldSchema,
      name,
      repositoryId: v.optional(v.undefined()),
    }),
  },
  setMembership: {
    operationId: 'repository.starList.setMembership',
    input: v.object({
      subject: resourceFieldSchema,
      name,
      repositoryId: resourceFieldSchema,
      included: v.boolean(),
    }),
  },
}

export const updateStarListContract = {
  authentication: 'required',
  actions,
  input: v.union([actions.create.input, actions.setMembership.input]),
  output: output,
} as const
