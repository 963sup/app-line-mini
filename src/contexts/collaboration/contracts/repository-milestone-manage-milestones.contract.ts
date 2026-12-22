import { resourceFieldSchema, resourceInputSchema } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { parseManageMilestonesInput } from './repository-manage-milestones-input.schema.ts'

const scope = {
  subject: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  id: resourceFieldSchema,
}
const version = v.number()
const fields = {
  title: resourceFieldSchema,
  description: v.optional(v.string()),
  dueOn: v.optional(v.nullable(v.string())),
}
const issueId = resourceFieldSchema

const output = v.object({
  status: v.picklist(['ok', 'forbidden', 'not-found', 'conflict', 'unauthenticated']),
})

const inputSchema = resourceInputSchema(parseManageMilestonesInput)
const actions = {
  create: {
    operationId: 'repository.milestone.create',
    input: inputSchema({
      ...scope,
      ...fields,
      version,
      action: v.literal('create'),
    }),
  },
  edit: {
    operationId: 'repository.milestone.update',
    input: inputSchema({
      ...scope,
      ...fields,
      version,
      action: v.literal('edit'),
    }),
  },
  delete: {
    operationId: 'repository.milestone.delete',
    input: inputSchema({
      ...scope,
      version,
      action: v.literal('delete'),
    }),
  },
  close: {
    operationId: 'repository.milestone.close',
    input: inputSchema({
      ...scope,
      version,
      action: v.literal('close'),
    }),
  },
  reopen: {
    operationId: 'repository.milestone.reopen',
    input: inputSchema({
      ...scope,
      version,
      action: v.literal('reopen'),
    }),
  },
  assign: {
    operationId: 'repository.milestoneAssignment.create',
    input: inputSchema({
      ...scope,
      issueId,
      previousId: v.nullable(v.string()),
      action: v.literal('assign'),
    }),
  },
  unassign: {
    operationId: 'repository.milestoneAssignment.delete',
    input: inputSchema({
      ...scope,
      issueId,
      action: v.literal('unassign'),
    }),
  },
}

export const manageMilestonesContract = {
  authentication: 'required',
  actions,
  input: v.union([
    actions.create.input,
    actions.edit.input,
    actions.delete.input,
    actions.close.input,
    actions.reopen.input,
    actions.assign.input,
    actions.unassign.input,
  ]),
  output,
} as const
