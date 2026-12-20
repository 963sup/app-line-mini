import { asciiResourceIdSchema } from '../../../core/resource/resource-input.core.ts'
import * as v from 'valibot'

const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const fields = {
  ownerId: asciiResourceIdSchema,
  id: asciiResourceIdSchema,
  sourceRepositoryId: asciiResourceIdSchema,
  sourceIssueId: asciiResourceIdSchema,
  destinationRepositoryId: asciiResourceIdSchema,
}
/** Read resolves an existing receipt by scope. Run also matches the title when replaying a receipt. */
const actions = {
  read: {
    operationId: 'automation.followUp.read',
    input: v.object({ ...fields, action: v.literal('read') }),
  },
  run: {
    operationId: 'automation.followUp.run',
    input: v.object({ ...fields, action: v.literal('run'), title }),
  },
} as const

const input = v.variant('action', [actions.read.input, actions.run.input])

export const followUpContract = {
  authentication: 'required',
  actions,
  input,
  output: v.union([
    v.object({
      status: v.literal('ok'),
      run: v.object({
        ...fields,
        title,
        actor: v.string(),
        destinationIssueId: asciiResourceIdSchema,
      }),
    }),
    v.object({
      status: v.picklist(['unauthenticated', 'forbidden', 'invalid', 'conflict', 'not-found']),
    }),
  ]),
  http: { method: 'POST', path: '/api/automation/follow-ups', status: 200 },
} as const
