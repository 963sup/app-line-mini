import { resourceFieldSchema, resourceInputSchema } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { parseManageLabelsInput } from './repository-manage-labels-input.schema.ts'

const scope = {
  subject: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  id: resourceFieldSchema,
}
const version = v.number()
const fields = {
  name: resourceFieldSchema,
  color: resourceFieldSchema,
  description: v.optional(v.string()),
}
const target = v.object({
  kind: v.picklist(['issue', 'discussion']),
  id: resourceFieldSchema,
})

const output = v.object({
  status: v.picklist(['ok', 'forbidden', 'not-found', 'conflict', 'unauthenticated']),
})

const inputSchema = resourceInputSchema(parseManageLabelsInput)
const actions = {
  create: {
    operationId: 'repository.label.create',
    input: inputSchema({
      ...scope,
      ...fields,
      version,
      action: v.literal('create'),
    }),
  },
  edit: {
    operationId: 'repository.label.update',
    input: inputSchema({
      ...scope,
      ...fields,
      version,
      action: v.literal('edit'),
    }),
  },
  delete: {
    operationId: 'repository.label.delete',
    input: inputSchema({
      ...scope,
      version,
      action: v.literal('delete'),
    }),
  },
  assign: {
    operationId: 'repository.labelAssignment.create',
    input: inputSchema({
      ...scope,
      target,
      action: v.literal('assign'),
    }),
  },
  unassign: {
    operationId: 'repository.labelAssignment.delete',
    input: inputSchema({
      ...scope,
      target,
      action: v.literal('unassign'),
    }),
  },
}

export const manageLabelsContract = {
  authentication: 'required',
  actions,
  input: v.union([
    actions.create.input,
    actions.edit.input,
    actions.delete.input,
    actions.assign.input,
    actions.unassign.input,
  ]),
  output,
} as const
