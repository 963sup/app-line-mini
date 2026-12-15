import * as v from 'valibot'

const id = v.pipe(
  v.string(),
  v.regex(/^[^/]{1,128}$/),
  v.check((s) => s !== '.' && s !== '..'),
)
const enterpriseId = v.pipe(
  id,
  v.regex(/^enterprise:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i),
)
const organizationId = v.pipe(id, v.regex(/^organization:.+/))
const uuid = v.pipe(v.string(), v.uuid())
const transactionId = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const reason = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const evidence = v.object({ fileId: id, revisionId: id })
const scope = {
  enterpriseId,
  organizationId: v.optional(organizationId),
  repositoryId: v.optional(id),
}
const actor = { ...scope, expectedSubject: id }
// Client-created intents remain UUIDs. Only the trusted checkout consumer creates session IDs.
const intentId = v.union([uuid, transactionId])
const recordScope = { ...actor, id: intentId }
const submit = v.object({
  ...actor,
  id: uuid,
  organizationId,
  repositoryId: id,
  action: v.literal('submit'),
  amount: version,
  reason,
  evidence,
})
const grant = v.object({
  ...actor,
  id: uuid,
  action: v.literal('grant'),
  beneficiaryId: id,
  amount: version,
  reason,
})
const read = v.object({ ...recordScope, action: v.literal('read') })
const reconcile = v.object({ ...recordScope, action: v.literal('reconcile') })
const list = v.object({
  ...actor,
  action: v.literal('list'),
  pendingOnly: v.optional(v.boolean()),
  summary: v.optional(v.boolean()),
  after: v.optional(transactionId),
})
const history = v.object({
  expectedSubject: id,
  action: v.literal('history'),
  includeSuggestion: v.optional(v.boolean()),
  checkoutIds: v.optional(v.pipe(v.array(transactionId), v.minLength(1), v.maxLength(50))),
  recentDecisions: v.optional(v.boolean()),
  after: v.optional(transactionId),
})
const recipients = v.object({ ...actor, action: v.literal('recipients'), after: v.optional(id) })
const approve = v.object({
  ...recordScope,
  action: v.literal('approve'),
  version,
  amount: v.optional(version),
})
const reject = v.object({ ...recordScope, action: v.literal('reject'), version })
const withdraw = v.object({ ...actor, id: uuid, action: v.literal('withdraw'), version })
const reverse = v.object({ ...recordScope, action: v.literal('reverse'), version, reason })
const record = v.object({
  ...scope,
  id: intentId,
  affiliationVersion: count,
  ownerGeneration: count,
  kind: v.picklist(['claim', 'reward', 'checkout']),
  estimate: v.optional(
    v.object({
      points: version,
      intervalMinutes: version,
      version,
      suggestedPoints: v.nullable(count),
    }),
  ),
  interval: v.optional(v.object({ checkedInAt: count, checkedOutAt: count })),
  beneficiaryId: id,
  submittedBy: id,
  amount: v.nullable(version),
  reason,
  evidence: v.optional(evidence),
  state: v.picklist(['pending', 'rejected', 'withdrawn', 'executed', 'reversed']),
  version,
  submittedAt: count,
  decidedBy: v.optional(id),
  decidedAt: v.optional(count),
  transactionId: v.optional(transactionId),
  reversedBy: v.optional(id),
  reversalId: v.optional(transactionId),
  reversalReason: v.optional(reason),
  reversedAt: v.optional(count),
})
const failure = v.object({
  status: v.picklist(['unauthenticated', 'forbidden', 'conflict', 'invalid', 'not-found']),
})
const recordOutput = v.union([failure, v.object({ status: v.literal('ok'), record })])
const listOutput = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    records: v.array(record),
    checkoutSummary: v.optional(
      v.object({
        pending: count,
        executed: count,
        rejected: count,
        reversed: count,
        points: count,
      }),
    ),
    nextCursor: v.nullable(transactionId),
  }),
])
const reconciliationOutput = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    reconciliation: v.picklist(['matched', 'mismatch', 'not-executed']),
  }),
])
const historyRecord = v.object({
  ...v.omit(record, [
    'submittedBy',
    'interval',
    'estimate',
    'evidence',
    'decidedBy',
    'reversedBy',
    'reversalReason',
  ]).entries,
  suggestedPoints: v.optional(v.nullable(count)),
})
const historyOutput = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    records: v.array(historyRecord),
    nextCursor: v.nullable(transactionId),
  }),
])
const recipientsOutput = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    recipients: v.array(v.object({ id, name: v.string() })),
    nextCursor: v.nullable(id),
  }),
])
const actions = {
  history: { operationId: 'finance.request.history', input: history, output: historyOutput },
  recipients: {
    operationId: 'finance.reward.recipients',
    input: recipients,
    output: recipientsOutput,
  },
  submit: { operationId: 'finance.request.submit', input: submit, output: recordOutput },
  read: { operationId: 'finance.request.read', input: read, output: recordOutput },
  reconcile: {
    operationId: 'finance.disbursement.reconcile',
    input: reconcile,
    output: reconciliationOutput,
  },
  list: { operationId: 'finance.request.list', input: list, output: listOutput },
  approve: { operationId: 'finance.request.approve', input: approve, output: recordOutput },
  reject: { operationId: 'finance.request.reject', input: reject, output: recordOutput },
  withdraw: { operationId: 'finance.request.withdraw', input: withdraw, output: recordOutput },
  grant: { operationId: 'finance.reward.grant', input: grant, output: recordOutput },
  reverse: { operationId: 'finance.disbursement.reverse', input: reverse, output: recordOutput },
} as const
/** Requests and rewards share only their source intent and receipt lifecycle. */
export const contract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [
    history,
    recipients,
    submit,
    read,
    list,
    approve,
    reject,
    withdraw,
    grant,
    reverse,
    reconcile,
  ]),
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const
export type DisbursementInput = v.InferOutput<typeof contract.input>
