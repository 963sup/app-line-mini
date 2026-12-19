import { expenseCurrencies } from '../../index.ts'
import { asciiResourceIdSchema } from '../../../../../../core/resource/input.ts'
import * as v from 'valibot'

const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const scope = {
  ownerId: asciiResourceIdSchema,
  repositoryId: asciiResourceIdSchema,
  id: asciiResourceIdSchema,
}

const description = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const amount = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const currency = v.picklist(expenseCurrencies)
const evidence = v.object({ fileId: asciiResourceIdSchema, revisionId: asciiResourceIdSchema })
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
const draftFields = {
  ...user,
  id: asciiResourceIdSchema,
  title: draftTitle,
  amount: draftAmount,
  currency,
}
const reviewFields = {
  ...user,
  id: asciiResourceIdSchema,
  version,
  submitter: asciiResourceIdSchema,
}

const record = v.object({
  id: asciiResourceIdSchema,
  version,
  description,
  amount,
  currency,
  evidence,
  submitter: v.string(),
  reviewer: v.optional(v.string()),
  payerId: v.optional(asciiResourceIdSchema),
  state: v.picklist(['pending', 'approved', 'rejected']),
})
const draft = v.object({
  id: asciiResourceIdSchema,
  version,
  title: draftTitle,
  amount: draftAmount,
  currency,
  receipt: v.optional(v.object({ ...evidence.entries, name: receiptName })),
})

const failure = v.object({
  status: v.picklist(['forbidden', 'unauthenticated', 'invalid', 'conflict', 'not-found']),
})
const recordOutput = v.union([v.object({ status: v.literal('ok'), record }), failure])
const draftOutput = v.union([v.object({ status: v.literal('ok'), draft }), failure])
const overviewOutput = v.union([
  v.object({
    status: v.literal('ok'),
    drafts: v.array(draft),
    claims: v.array(record),
    payers: v.array(v.object({ id: asciiResourceIdSchema, name: v.string() })),
  }),
  failure,
])
const listOutput = v.union([
  v.object({
    status: v.literal('ok'),
    rows: v.array(
      v.object({
        id: asciiResourceIdSchema,
        title: description,
        version,
        expense: v.object({
          amount,
          currency,
          state: record.entries.state,
          canReview: v.boolean(),
        }),
      }),
    ),
    nextCursor: v.nullable(asciiResourceIdSchema),
    canWrite: v.boolean(),
  }),
  failure,
])
const summaryOutput = v.union([
  v.object({
    status: v.literal('ok'),
    totals: v.array(
      v.object({ currency, count: v.number(), minorUnits: v.pipe(v.string(), v.regex(/^\d+$/)) }),
    ),
  }),
  failure,
])

const actions = {
  personal: {
    output: overviewOutput,
    operationId: 'finance.expenseClaim.personal',
    input: v.object({ ...user, action: v.literal('personal') }),
  },
  createDraft: {
    output: draftOutput,
    operationId: 'finance.expenseClaim.createDraft',
    input: v.object({
      ...draftFields,
      action: v.literal('createDraft'),
      version: v.optional(v.never()),
    }),
  },
  updateDraft: {
    output: draftOutput,
    operationId: 'finance.expenseClaim.updateDraft',
    input: v.object({ ...draftFields, version, action: v.literal('updateDraft') }),
  },
  attachReceipt: {
    output: draftOutput,
    operationId: 'finance.expenseClaim.attachReceipt',
    input: v.object({
      ...user,
      id: asciiResourceIdSchema,
      action: v.literal('attachReceipt'),
      version,
      receipt,
    }),
  },
  submitPersonal: {
    output: recordOutput,
    operationId: 'finance.expenseClaim.submitPersonal',
    input: v.object({
      ...user,
      id: asciiResourceIdSchema,
      action: v.literal('submitPersonal'),
      version,
      payerId: asciiResourceIdSchema,
    }),
  },
  approvePersonal: {
    output: recordOutput,
    operationId: 'finance.expenseClaim.approvePersonal',
    input: v.object({ ...reviewFields, action: v.literal('approvePersonal') }),
  },
  rejectPersonal: {
    output: recordOutput,
    operationId: 'finance.expenseClaim.rejectPersonal',
    input: v.object({ ...reviewFields, action: v.literal('rejectPersonal') }),
  },
  summarize: {
    output: summaryOutput,
    operationId: 'finance.expenseClaim.summarize',
    input: v.object({
      action: v.literal('summarize'),
      references: v.pipe(v.array(v.object(scope)), v.maxLength(30)),
    }),
  },
  read: {
    output: recordOutput,
    operationId: 'finance.expenseClaim.read',
    input: v.object({ ...commandScope, action: v.literal('read') }),
  },
  list: {
    output: listOutput,
    operationId: 'finance.expenseClaim.list',
    input: v.object({
      ownerId: asciiResourceIdSchema,
      repositoryId: asciiResourceIdSchema,
      subject: user.expectedSubject,
      action: v.literal('list'),
      cursor: v.optional(asciiResourceIdSchema),
    }),
  },
  submit: {
    output: recordOutput,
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
    output: recordOutput,
    operationId: 'finance.expenseClaim.approve',
    input: v.object({ ...commandScope, action: v.literal('approve'), version }),
  },
  reject: {
    output: recordOutput,
    operationId: 'finance.expenseClaim.reject',
    input: v.object({ ...commandScope, action: v.literal('reject'), version }),
  },
} as const

const named = v.variant('action', [
  actions.personal.input,
  actions.createDraft.input,
  actions.updateDraft.input,
  actions.attachReceipt.input,
  actions.submitPersonal.input,
  actions.approvePersonal.input,
  actions.rejectPersonal.input,
  actions.read.input,
  actions.summarize.input,
  actions.list.input,
  actions.submit.input,
  actions.approve.input,
  actions.reject.input,
])
const legacyDraft = v.pipe(
  v.object({ ...draftFields, action: v.literal('saveDraft'), version: v.optional(version) }),
  v.transform(({ version: inputVersion, ...inputDraft }) =>
    inputVersion === undefined
      ? { ...inputDraft, action: 'createDraft' as const }
      : { ...inputDraft, version: inputVersion, action: 'updateDraft' as const },
  ),
)
const legacyReview = v.pipe(
  v.object({
    ...reviewFields,
    action: v.literal('reviewPersonal'),
    decision: v.picklist(['approve', 'reject']),
  }),
  v.transform(({ decision, ...review }) => ({
    ...review,
    action: decision === 'approve' ? ('approvePersonal' as const) : ('rejectPersonal' as const),
  })),
)
const input = v.union([named, legacyDraft, legacyReview])
export const expenseClaimContract = {
  authentication: 'required',
  actions,
  input,
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
  http: { method: 'POST', path: '/api/finance/claims', status: 200 },
} as const
