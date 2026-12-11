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
const user = { expectedSubject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)) }
const commandScope = { ...scope, subject: v.optional(user.expectedSubject) }
const draftAmount = v.pipe(v.string(), v.trim(), v.maxLength(12))
const draftTitle = description
const receiptName = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(255))
const receipt = v.object({
  name: receiptName,
  mediaType: v.picklist(['image/png', 'image/jpeg', 'application/pdf']),
  data: v.pipe(v.string(), v.nonEmpty(), v.maxLength(349_528), v.regex(/^[A-Za-z0-9+/]+={0,2}$/)),
})

const actions = {
  personal: {
    operationId: 'finance.expenseClaim.personal',
    input: v.object({ ...user, action: v.literal('personal') }),
  },
  saveDraft: {
    operationId: 'finance.expenseClaim.saveDraft',
    input: v.object({
      ...user,
      id,
      action: v.literal('saveDraft'),
      version: v.optional(version),
      title: draftTitle,
      amount: draftAmount,
      currency,
    }),
  },
  attachReceipt: {
    operationId: 'finance.expenseClaim.attachReceipt',
    input: v.object({ ...user, id, action: v.literal('attachReceipt'), version, receipt }),
  },
  submitPersonal: {
    operationId: 'finance.expenseClaim.submitPersonal',
    input: v.object({ ...user, id, action: v.literal('submitPersonal'), version, payerId: id }),
  },
  reviewPersonal: {
    operationId: 'finance.expenseClaim.reviewPersonal',
    input: v.object({
      ...user,
      id,
      action: v.literal('reviewPersonal'),
      version,
      submitter: id,
      decision: v.picklist(['approve', 'reject']),
    }),
  },
  summarize: {
    operationId: 'finance.expenseClaim.summarize',
    input: v.object({
      action: v.literal('summarize'),
      references: v.pipe(v.array(v.object(scope)), v.maxLength(30)),
    }),
  },
  read: {
    operationId: 'finance.expenseClaim.read',
    input: v.object({ ...commandScope, action: v.literal('read') }),
  },
  list: {
    operationId: 'finance.expenseClaim.list',
    input: v.object({
      ownerId: id,
      repositoryId: id,
      subject: user.expectedSubject,
      action: v.literal('list'),
      cursor: v.optional(id),
    }),
  },
  submit: {
    operationId: 'finance.expenseClaim.submit',
    input: v.object({
      ...commandScope,
      action: v.literal('submit'),
      description,
      amount,
      currency,
      evidence,
    }),
  },
  approve: {
    operationId: 'finance.expenseClaim.approve',
    input: v.object({ ...commandScope, action: v.literal('approve'), version }),
  },
  reject: {
    operationId: 'finance.expenseClaim.reject',
    input: v.object({ ...commandScope, action: v.literal('reject'), version }),
  },
} as const

const input = v.variant('action', [
  actions.personal.input,
  actions.saveDraft.input,
  actions.attachReceipt.input,
  actions.submitPersonal.input,
  actions.reviewPersonal.input,
  actions.read.input,
  actions.summarize.input,
  actions.list.input,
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
  payerId: v.optional(id),
  state: v.picklist(['pending', 'approved', 'rejected']),
})
const draft = v.object({
  id,
  version,
  title: draftTitle,
  amount: draftAmount,
  currency,
  receipt: v.optional(v.object({ ...evidence.entries, name: receiptName })),
})

export const contract = {
  authentication: 'required',
  actions,
  input,
  output: v.union([
    v.object({
      status: v.literal('ok'),
      rows: v.array(
        v.object({
          id,
          title: description,
          version,
          expense: v.object({
            amount,
            currency,
            state: v.picklist(['pending', 'approved', 'rejected']),
            canReview: v.boolean(),
          }),
        }),
      ),
      nextCursor: v.nullable(id),
      canWrite: v.boolean(),
    }),
    v.object({
      status: v.literal('ok'),
      drafts: v.array(draft),
      claims: v.array(record),
      payers: v.array(v.object({ id, name: v.string() })),
    }),
    v.object({ status: v.literal('ok'), draft }),
    v.object({
      status: v.literal('ok'),
      totals: v.array(
        v.object({ currency, count: v.number(), minorUnits: v.pipe(v.string(), v.regex(/^\d+$/)) }),
      ),
    }),
    v.object({ status: v.literal('ok'), record: v.optional(record) }),
    v.object({
      status: v.picklist(['forbidden', 'unauthenticated', 'invalid', 'conflict', 'not-found']),
    }),
  ]),
  http: { method: 'POST', path: '/api/finance/claims', status: 200 },
} as const
