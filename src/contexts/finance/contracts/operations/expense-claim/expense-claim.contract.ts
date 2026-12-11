import * as v from 'valibot'

const id = v.pipe(
  v.string(),
  v.regex(/^[A-Za-z0-9_:.-]{1,128}$/),
  v.check((value) => value !== '.' && value !== '..'),
)
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const scope = { ownerId: id, repositoryId: id, id }

const description = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const amount = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const currency = v.picklist(['TWD', 'USD', 'JPY'])
const evidence = v.object({ fileId: id, revisionId: id })

const actions = {
  read: {
    operationId: 'finance.expenseClaim.read',
    input: v.object({ ...scope, action: v.literal('read') }),
  },
  submit: {
    operationId: 'finance.expenseClaim.submit',
    input: v.object({
      ...scope,
      action: v.literal('submit'),
      description,
      amount,
      currency,
      evidence,
    }),
  },
  approve: {
    operationId: 'finance.expenseClaim.approve',
    input: v.object({ ...scope, action: v.literal('approve'), version }),
  },
  reject: {
    operationId: 'finance.expenseClaim.reject',
    input: v.object({ ...scope, action: v.literal('reject'), version }),
  },
} as const

const input = v.variant('action', [
  actions.read.input,
  actions.submit.input,
  actions.approve.input,
  actions.reject.input,
])
const record = v.object({
  id,
  version,
  description,
  amount,
  currency,
  evidence,
  submitter: v.string(),
  reviewer: v.optional(v.string()),
  state: v.picklist(['pending', 'approved', 'rejected']),
})

export const contract = {
  authentication: 'required',
  actions,
  input,
  output: v.union([
    v.object({ status: v.literal('ok'), record: v.optional(record) }),
    v.object({
      status: v.picklist(['forbidden', 'unauthenticated', 'invalid', 'conflict', 'not-found']),
    }),
  ]),
  http: { method: 'POST', path: '/api/finance/claims', status: 200 },
} as const
