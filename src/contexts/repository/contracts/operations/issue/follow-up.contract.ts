import * as v from 'valibot'

const id = v.pipe(
  v.string(),
  v.regex(/^[A-Za-z0-9_:.-]{1,128}$/),
  v.check((value) => value !== '.' && value !== '..'),
)
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const fields = {
  ownerId: id,
  id,
  sourceRepositoryId: id,
  sourceIssueId: id,
  destinationRepositoryId: id,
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

export const contract = {
  authentication: 'required',
  actions,
  input,
  output: v.union([
    v.object({
      status: v.literal('ok'),
      run: v.object({ ...fields, title, actor: v.string(), destinationIssueId: id }),
    }),
    v.object({
      status: v.picklist(['unauthenticated', 'forbidden', 'invalid', 'conflict', 'not-found']),
    }),
  ]),
  http: { method: 'POST', path: '/api/automation/follow-ups', status: 200 },
} as const
