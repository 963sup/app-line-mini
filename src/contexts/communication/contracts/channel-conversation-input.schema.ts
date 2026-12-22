import { isAsciiResourceId } from '../../../core/resource/resource-input.core.ts'
import { candidateFields } from './channel-conversation-candidate.schema.ts'
import type { FixedFileReference } from '../../operations/contracts/resource-public.api.ts'
import * as v from 'valibot'

const asciiResourceIdSchema = v.custom<string>(isAsciiResourceId)

const groupId = v.pipe(v.string(), v.regex(/^C[0-9a-f]{32}$/i))
const destination = v.pipe(v.string(), v.regex(/^U[0-9a-f]{32}$/i))
const resource = v.object({
  kind: v.literal('Repository'),
  id: v.pipe(v.string(), v.regex(/^[a-z0-9_-]{1,128}$/i)),
})
export const conversationScope = { groupId, destination, resource }
export const assistantScope = v.object({ groupId, resource })
const scope = conversationScope
const short = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(80))
export const digestRevision = {
  policyId: v.pipe(v.string(), v.uuid()),
  version: v.pipe(v.number(), v.integer(), v.minValue(0)),
}
export const digestNotice = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(300))
const tool = {
  ...scope,
  policyId: v.pipe(v.string(), v.uuid()),
  itemId: v.string(),
  origin: v.picklist(['message', 'candidate']),
  sourceVersion: v.pipe(v.number(), v.integer()),
}

export const conversationInput = v.variant('action', [
  v.object({
    ...scope,
    action: v.literal('conversation-reindex'),
    vectors: v.optional(v.boolean()),
    policyId: v.pipe(v.string(), v.uuid()),
    before: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1))),
  }),
  v.pipe(
    v.object({
      ...scope,
      action: v.literal('conversation-enable'),
      candidateTimeZone: v.optional(
        v.pipe(
          v.string(),
          v.maxLength(80),
          v.check((zone) => {
            try {
              new Intl.DateTimeFormat('en', { timeZone: zone })
              return !!zone
            } catch {
              return false
            }
          }),
        ),
      ),
      includeMediaInAnswers: v.optional(v.boolean()),
      questionLimit: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(10000))),
      semantic: v.optional(v.boolean()),
      aliases: v.optional(
        v.pipe(v.array(v.object({ alias: short, term: short })), v.maxLength(20)),
      ),
      memberAnswers: v.optional(
        v.pipe(v.array(v.object({ userId: destination, name: short })), v.maxLength(30)),
      ),
      processAttachmentContent: v.optional(v.boolean()),
      collectAttachmentMetadata: v.optional(v.boolean()),
      archiveAttachmentsToFiles: v.optional(v.boolean()),
      membersNotifiedAndAuthorized: v.literal(true),
      notice: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(300)),
      authors: v.pipe(v.array(destination), v.minLength(1), v.maxLength(50)),
      retentionHours: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(168)),
    }),
    v.check(
      (input) => !input.processAttachmentContent || !!input.candidateTimeZone,
      '解析附件必須明確授權候選抽取並提供時區',
    ),
    v.check(
      (input) => !input.includeMediaInAnswers || input.processAttachmentContent === true,
      '引用媒體回答問題必須先授權附件內容解析',
    ),
  ),
  v.object({
    ...scope,
    action: v.literal('conversation-retry'),
    policyId: v.pipe(v.string(), v.uuid()),
  }),
  v.object({ ...scope, action: v.literal('conversation-digest-settings') }),
  v.object({
    ...scope,
    action: v.literal('conversation-set-digest'),
    ...digestRevision,
    recipient: v.nullable(destination),
    notice: v.optional(digestNotice),
  }),
  v.object({ ...tool, action: v.literal('conversation-complete-item') }),
  v.object({
    ...tool,
    action: v.literal('conversation-change-date'),
    date: v.nullable(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/u))),
    expectedDate: v.nullable(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/u))),
  }),
  v.object({ ...tool, action: v.literal('conversation-cancel-arrangement') }),
  v.object({ ...tool, action: v.literal('conversation-withdraw-announcement') }),
  v.object({
    ...tool,
    action: v.literal('conversation-submit-expense'),
    evidence: v.object({
      fileId: asciiResourceIdSchema,
      revisionId: asciiResourceIdSchema,
    }) satisfies v.GenericSchema<unknown, FixedFileReference>,
  }),
  v.object({
    ...scope,
    action: v.literal('conversation-disable'),
    policyId: v.pipe(v.string(), v.uuid()),
  }),
  v.object({
    ...scope,
    action: v.literal('conversation-delete-message'),
    messageId: v.pipe(v.string(), v.regex(/^[a-z0-9_-]{1,128}$/i)),
  }),
  v.object({
    ...scope,
    action: v.literal('conversation-confirm'),
    policyId: v.string(),
    messageId: v.string(),
    sourceVersion: v.number(),
  }),
  v.object({
    ...scope,
    action: v.literal('conversation-review-candidate'),
    policyId: v.string(),
    candidateId: v.string(),
    revision: v.pipe(v.number(), v.integer()),
    decision: v.picklist(['confirm', 'reject', 'edit']),
    fields: v.optional(candidateFields),
  }),
  v.object({
    ...scope,
    action: v.literal('conversation-query'),
    history: v.optional(
      v.object({
        policyId: v.pipe(v.string(), v.uuid()),
        query: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(300))),
        before: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1))),
        limit: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(50))),
      }),
    ),
  }),
  v.object({
    ...scope,
    action: v.literal('conversation-ask'),
    question: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(300)),
  }),
  v.object({
    ...scope,
    action: v.literal('conversation-note'),
    policyId: v.pipe(v.string(), v.uuid()),
    text: v.pipe(v.string(), v.trim(), v.maxLength(1000)),
  }),
  v.object({
    ...scope,
    action: v.literal('conversation-private-search'),
    policyId: v.pipe(v.string(), v.uuid()),
    query: short,
    groups: v.pipe(
      v.array(v.object({ groupId, policyId: v.pipe(v.string(), v.uuid()) })),
      v.maxLength(3),
    ),
  }),
  v.object({ ...scope, action: v.literal('conversation-summary') }),
])

/** The validated command has one source; the transport schema does not decide eligibility. */
export type ConversationInput = v.InferOutput<typeof conversationInput>
