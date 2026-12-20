import * as v from 'valibot'
import { parseManageMilestonesInput } from './repository-manage-milestones-input.schema.ts'
import {
  parsedResourceInput,
  resourceFieldSchema,
} from '../../../core/resource/resource-input.core.ts'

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

const actions = {
  create: {
    operationId: 'repository.milestone.create',
    input: parsedResourceInput(
      {
        ...scope,
        ...fields,
        version,
        action: v.literal('create'),
      },
      parseManageMilestonesInput,
    ),
  },
  edit: {
    operationId: 'repository.milestone.update',
    input: parsedResourceInput(
      {
        ...scope,
        ...fields,
        version,
        action: v.literal('edit'),
      },
      parseManageMilestonesInput,
    ),
  },
  delete: {
    operationId: 'repository.milestone.delete',
    input: parsedResourceInput(
      {
        ...scope,
        version,
        action: v.literal('delete'),
      },
      parseManageMilestonesInput,
    ),
  },
  close: {
    operationId: 'repository.milestone.close',
    input: parsedResourceInput(
      {
        ...scope,
        version,
        action: v.literal('close'),
      },
      parseManageMilestonesInput,
    ),
  },
  reopen: {
    operationId: 'repository.milestone.reopen',
    input: parsedResourceInput(
      {
        ...scope,
        version,
        action: v.literal('reopen'),
      },
      parseManageMilestonesInput,
    ),
  },
  assign: {
    operationId: 'repository.milestoneAssignment.create',
    input: parsedResourceInput(
      {
        ...scope,
        issueId,
        previousId: v.nullable(v.string()),
        action: v.literal('assign'),
      },
      parseManageMilestonesInput,
    ),
  },
  unassign: {
    operationId: 'repository.milestoneAssignment.delete',
    input: parsedResourceInput(
      {
        ...scope,
        issueId,
        action: v.literal('unassign'),
      },
      parseManageMilestonesInput,
    ),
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
