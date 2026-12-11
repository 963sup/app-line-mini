import * as v from 'valibot'
import { parseManageIssueRelationsInput } from './manage-issue-relations.input.ts'
import {
  parsedResourceInput,
  resourceFieldSchema as id,
} from '../../../../../core/resource/input.ts'

const scope = {
  subject: id,
  repositoryId: id,
  sourceId: id,
  targetRepositoryId: id,
  targetNumber: id,
  targetOwnerId: v.optional(id),
}
const parent = v.object({ repositoryId: id, number: id, ownerId: v.optional(id) })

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

export const contract = {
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
