import * as v from 'valibot'
import type { OperationContract } from '../../../../../../core/operation/contract.ts'
import { resourceFieldSchema } from '../../../../../../core/resource/input.ts'
import type { ManageIssueItemsCommand } from '../../../application/ports/in/project-item/manage-issue-items.ts'

const add = {
  operationId: 'project.projectItem.addIssue',
  input: v.object({
    action: v.literal('add'),
    projectId: resourceFieldSchema,
    issueId: resourceFieldSchema,
  }),
  output: v.union([
    v.object({ status: v.literal('ok'), itemId: v.string() }),
    v.object({ status: v.picklist(['conflict', 'not-found', 'forbidden', 'unauthenticated']) }),
  ]),
} as const satisfies Pick<OperationContract, 'operationId' | 'input' | 'output'>
const remove = {
  operationId: 'project.projectItem.removeIssue',
  input: v.object({
    action: v.literal('remove'),
    projectId: resourceFieldSchema,
    itemId: resourceFieldSchema,
  }),
  output: v.object({ status: v.picklist(['ok', 'not-found', 'forbidden', 'unauthenticated']) }),
} as const satisfies Pick<OperationContract, 'operationId' | 'input' | 'output'>

const actions = { add, remove }
export const manageIssueItemsContract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/project/manage-issue-items', status: 200 },
  actions,
  input: v.variant('action', [add.input, remove.input], '無效的收錄操作'),
  outputFor(input: ManageIssueItemsCommand) {
    return actions[input.action].output
  },
} as const
