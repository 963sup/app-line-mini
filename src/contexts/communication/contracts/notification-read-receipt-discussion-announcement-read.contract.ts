import * as v from 'valibot'
import {
  isResourceField,
  missingResourceField,
} from '../../../core/resource/resource-input.core.ts'

const resourceFieldSchema = v.custom<string>(isResourceField, missingResourceField)

const target = {
  subject: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  discussionId: v.pipe(v.string(), v.uuid()),
  ownerGeneration: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  version: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
}
const actions = {
  read: {
    operationId: 'notification.discussionAnnouncementRead.read',
    input: v.object({ ...target, action: v.literal('read') }),
  },
  mark: {
    operationId: 'notification.discussionAnnouncementRead.mark',
    input: v.object({ ...target, action: v.literal('mark') }),
  },
}
export const discussionAnnouncementReadContract = {
  authentication: 'required',
  actions,
  input: v.union([actions.read.input, actions.mark.input]),
  output: v.union([
    v.object({ status: v.literal('ok'), read: v.boolean() }),
    v.object({ status: v.picklist(['not-found', 'forbidden', 'conflict', 'unauthenticated']) }),
  ]),
} as const
export type DiscussionAnnouncementReadInput = v.InferOutput<
  typeof discussionAnnouncementReadContract.input
>
