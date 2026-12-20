import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import type { AssignmentNotice } from './notification-public.api.ts'

import { cursorSchema, readInboxInput } from './notification-read-inbox-input.schema.ts'

const repository = {
  ownerId: v.string(),
  repositoryId: v.string(),
  repositoryName: v.string(),
}
const assignmentNotice = v.object({
  threadId: v.string(),
  issueId: v.optional(v.string()),
  resourceKind: v.optional(v.picklist(['pull', 'discussion'])),
  resourceId: v.optional(v.string()),
  version: v.number(),
  ...repository,
  number: v.number(),
  title: v.string(),
  reason: v.optional(
    v.picklist(['assignment', 'mention', 'participation', 'subscription', 'watch', 'review']),
  ),
  occurredAt: v.number(),
  subscribed: v.optional(v.boolean()),
  resourceSubscribed: v.boolean(),
  read: v.boolean(),
  saved: v.boolean(),
  done: v.boolean(),
}) satisfies v.GenericSchema<AssignmentNotice>
export const readInboxContract = {
  operationId: 'notification.inbox.read',
  authentication: 'required',
  input: readInboxInput,
  output: v.union([
    v.object({
      status: v.literal('ok'),
      notices: v.array(assignmentNotice),
      nextCursor: v.nullable(cursorSchema),
      repositories: v.optional(v.array(v.object({ ...repository, count: v.number() }))),
      watching: v.optional(v.array(v.object({ ...repository, since: v.number() }))),
    }),
    v.object({ status: v.picklist(['unauthenticated', 'forbidden']) }),
  ]),
} as const satisfies OperationContract
