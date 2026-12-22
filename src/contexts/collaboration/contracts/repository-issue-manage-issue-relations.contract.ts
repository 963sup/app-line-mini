import { resourceFieldSchema, resourceInputSchema } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { parseManageIssueRelationsInput } from './repository-manage-issue-relations-input.schema.ts'

const scope = {
  subject: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  sourceId: resourceFieldSchema,
  targetRepositoryId: resourceFieldSchema,
  targetNumber: resourceFieldSchema,
  targetOwnerId: v.optional(resourceFieldSchema),
}
const parent = v.object({
  repositoryId: resourceFieldSchema,
  number: resourceFieldSchema,
  ownerId: v.optional(resourceFieldSchema),
})

const output = v.object({
  status: v.picklist(['ok', 'forbidden', 'not-found', 'conflict', 'unauthenticated']),
})

const inputSchema = resourceInputSchema(parseManageIssueRelationsInput)
const actions = {
  linkSubIssue: {
    operationId: 'repository.subIssue.link',
    input: inputSchema({
      ...scope,
      kind: v.literal('sub-issue'),
      action: v.literal('link'),
    }),
  },
  unlinkSubIssue: {
    operationId: 'repository.subIssue.unlink',
    input: inputSchema({
      ...scope,
      kind: v.literal('sub-issue'),
      action: v.literal('unlink'),
    }),
  },
  reparent: {
    operationId: 'repository.subIssue.reparent',
    input: inputSchema({
      ...scope,
      kind: v.literal('sub-issue'),
      newParent: parent,
      action: v.literal('reparent'),
    }),
  },
  linkDependency: {
    operationId: 'repository.issueDependency.link',
    input: inputSchema({
      ...scope,
      kind: v.literal('blocks'),
      action: v.literal('link'),
    }),
  },
  unlinkDependency: {
    operationId: 'repository.issueDependency.unlink',
    input: inputSchema({
      ...scope,
      kind: v.literal('blocks'),
      action: v.literal('unlink'),
    }),
  },
}

export const manageIssueRelationsContract = {
  authentication: 'required',
  actions,
  input: v.union([
    actions.linkSubIssue.input,
    actions.unlinkSubIssue.input,
    actions.reparent.input,
    actions.linkDependency.input,
    actions.unlinkDependency.input,
  ]),
  output,
} as const
