import * as v from 'valibot'
import { parsedOperationInput } from '../../../../../core/operation/parsed-input.ts'
import { parseManageLabelsInput } from './manage-labels.input.ts'
import { resourceFieldSchema } from '../../../../../core/resource/input.ts'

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

const actions = {
  create: {
    operationId: 'repository.label.create',
    input: parsedOperationInput(
      {
        ...scope,
        ...fields,
        version,
        action: v.literal('create'),
      },
      parseManageLabelsInput,
    ),
  },
  edit: {
    operationId: 'repository.label.update',
    input: parsedOperationInput(
      {
        ...scope,
        ...fields,
        version,
        action: v.literal('edit'),
      },
      parseManageLabelsInput,
    ),
  },
  delete: {
    operationId: 'repository.label.delete',
    input: parsedOperationInput(
      {
        ...scope,
        version,
        action: v.literal('delete'),
      },
      parseManageLabelsInput,
    ),
  },
  assign: {
    operationId: 'repository.labelAssignment.create',
    input: parsedOperationInput(
      {
        ...scope,
        target,
        action: v.literal('assign'),
      },
      parseManageLabelsInput,
    ),
  },
  unassign: {
    operationId: 'repository.labelAssignment.delete',
    input: parsedOperationInput(
      {
        ...scope,
        target,
        action: v.literal('unassign'),
      },
      parseManageLabelsInput,
    ),
  },
}

export const contract = {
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
