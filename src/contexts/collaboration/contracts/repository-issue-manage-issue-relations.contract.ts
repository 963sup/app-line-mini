import * as v from 'valibot'
import { parseManageIssueRelationsInput } from './repository-manage-issue-relations-input.schema.ts'
import {
  parsedResourceInput,
  resourceFieldSchema,
} from '../../../core/resource/resource-input.core.ts'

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

const actions = {
  linkSubIssue: {
    operationId: 'repository.subIssue.link',
    input: parsedResourceInput(
      {
        ...scope,
        kind: v.literal('sub-issue'),
        action: v.literal('link'),
      },
      parseManageIssueRelationsInput,
    ),
  },
  unlinkSubIssue: {
    operationId: 'repository.subIssue.unlink',
    input: parsedResourceInput(
      {
        ...scope,
        kind: v.literal('sub-issue'),
        action: v.literal('unlink'),
      },
      parseManageIssueRelationsInput,
    ),
  },
  reparent: {
    operationId: 'repository.subIssue.reparent',
    input: parsedResourceInput(
      {
        ...scope,
        kind: v.literal('sub-issue'),
        newParent: parent,
        action: v.literal('reparent'),
      },
      parseManageIssueRelationsInput,
    ),
  },
  linkDependency: {
    operationId: 'repository.issueDependency.link',
    input: parsedResourceInput(
      {
        ...scope,
        kind: v.literal('blocks'),
        action: v.literal('link'),
      },
      parseManageIssueRelationsInput,
    ),
  },
  unlinkDependency: {
    operationId: 'repository.issueDependency.unlink',
    input: parsedResourceInput(
      {
        ...scope,
        kind: v.literal('blocks'),
        action: v.literal('unlink'),
      },
      parseManageIssueRelationsInput,
    ),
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
