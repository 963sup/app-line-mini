import * as v from 'valibot'

import { contract as announcement } from '../../../contexts/content/contracts/operations/announcement/announcement.contract.ts'
import { contract as expenseClaim } from '../../../contexts/finance/contracts/operations/expense-claim/expense-claim.contract.ts'

const { id, title, body } = announcement.actions.publish.input.entries
const { version } = expenseClaim.actions.approve.input.entries
const { evidence } = expenseClaim.actions.submit.input.entries
const date = v.nullable(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/u)))
const scope = {
  subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
  ownerId: id,
  repositoryId: v.optional(id),
  kind: v.picklist(['task', 'event', 'reminder', 'announcement', 'expense']),
}
const target = { ...scope, id }

export const nativeToolsInput = v.variant('action', [
  v.object({ ...scope, action: v.literal('list'), cursor: v.optional(id) }),
  v.object({ ...target, action: v.literal('create'), title, date }),
  v.object({
    ...target,
    action: v.literal('edit'),
    title,
    date,
    expectedTitle: title,
    expectedDate: date,
  }),
  v.object({ ...target, action: v.literal('complete') }),
  v.object({ ...target, action: v.literal('reopen') }),
  v.object({ ...target, action: v.literal('delete') }),
  v.object({ ...target, action: v.literal('cancel') }),
  v.object({
    ...target,
    action: v.literal('publish'),
    title,
    body,
  }),
  v.object({
    ...target,
    action: v.literal('revise'),
    title,
    body,
    version,
  }),
  v.object({ ...target, action: v.literal('withdraw'), version }),
  v.object({
    ...target,
    action: v.literal('submit'),
    title,
    amount: v.pipe(v.string(), v.maxLength(12)),
    currency: v.picklist(['TWD', 'JPY', 'USD']),
    evidence,
  }),
  v.object({ ...target, action: v.literal('approve'), version }),
  v.object({ ...target, action: v.literal('reject'), version }),
])

export type NativeToolsInput = v.InferOutput<typeof nativeToolsInput>
