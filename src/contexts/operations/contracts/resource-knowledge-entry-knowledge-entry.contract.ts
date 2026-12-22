import { isAsciiResourceId } from '../../../core/resource/resource-input.core.ts'
import * as v from 'valibot'

const asciiResourceIdSchema = v.custom<string>(isAsciiResourceId)

const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const scope = {
  ownerId: asciiResourceIdSchema,
  repositoryId: asciiResourceIdSchema,
  id: asciiResourceIdSchema,
}
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const claim = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(4_096))
const evidence = v.object({ fileId: asciiResourceIdSchema, revisionId: asciiResourceIdSchema })

const actions = {
  read: {
    operationId: 'knowledge.knowledgeEntry.read',
    input: v.object({ ...scope, action: v.literal('read') }),
  },
  draft: {
    operationId: 'knowledge.knowledgeEntry.draft',
    input: v.object({ ...scope, action: v.literal('draft'), title, claim, evidence }),
  },
  verify: {
    operationId: 'knowledge.knowledgeEntry.verify',
    input: v.object({ ...scope, action: v.literal('verify'), version }),
  },
  publish: {
    operationId: 'knowledge.knowledgeEntry.publish',
    input: v.object({ ...scope, action: v.literal('publish'), version }),
  },
  withdraw: {
    operationId: 'knowledge.knowledgeEntry.withdraw',
    input: v.object({ ...scope, action: v.literal('withdraw'), version }),
  },
} as const

const input = v.variant('action', [
  actions.read.input,
  actions.draft.input,
  actions.verify.input,
  actions.publish.input,
  actions.withdraw.input,
])
const record = v.object({
  id: asciiResourceIdSchema,
  version,
  title,
  claim,
  evidence,
  state: v.picklist(['draft', 'verified', 'published', 'withdrawn']),
})

export const knowledgeEntryContract = {
  authentication: 'required',
  actions,
  input,
  output: v.union([
    v.object({ status: v.literal('ok'), record: v.optional(record) }),
    v.object({
      status: v.picklist(['forbidden', 'unauthenticated', 'invalid', 'conflict', 'not-found']),
    }),
  ]),
  http: { method: 'POST', path: '/api/knowledge/entries', status: 200 },
} as const
