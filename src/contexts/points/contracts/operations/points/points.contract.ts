import * as v from 'valibot'

/** RPC schemas bound to the authenticated subject and organization, never a client balance. */
const id = v.pipe(
  v.string(),
  v.regex(/^[^/]{1,128}$/),
  v.check((s) => s !== '.' && s !== '..'),
)
const org = v.pipe(id, v.regex(/^organization:.+/))
const name = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(120))
const reason = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const amount = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const transactionId = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const scope = { expectedSubject: id, organizationId: org }
const target = { ...scope, userId: id }
const adjustment = { ...target, requestId: v.pipe(v.string(), v.uuid()), amount, reason }
const read = v.object({ ...target, action: v.literal('read'), beforeVersion: v.optional(amount) })
const create = v.object({ ...scope, action: v.literal('create'), name })
const grant = v.object({ ...adjustment, action: v.literal('grant') })
const deduct = v.object({ ...adjustment, action: v.literal('deduct') })
const reverse = v.object({ ...target, action: v.literal('reverse'), transactionId, reason })
const program = v.object({ organizationId: org, name, createdAt: version, createdBy: id })
const account = v.object({ organizationId: org, userId: id, balance: version, version })
const transaction = v.object({
  id: transactionId,
  organizationId: org,
  userId: id,
  actorId: id,
  type: v.picklist(['grant', 'deduct', 'reverse']),
  delta: v.pipe(v.number(), v.safeInteger()),
  reason,
  balanceAfter: version,
  version: amount,
  occurredAt: version,
  reversalOf: v.optional(transactionId),
})
const failure = v.object({
  status: v.picklist(['unauthenticated', 'forbidden', 'invalid', 'conflict', 'not-found']),
})
const readOutput = v.union([
  v.object({
    status: v.literal('ok'),
    program: v.nullable(program),
    account,
    transactions: v.array(transaction),
    nextCursor: v.nullable(amount),
    canManage: v.boolean(),
    members: v.array(id),
  }),
  failure,
])
const createOutput = v.union([v.object({ status: v.literal('ok'), program }), failure])
const changeOutput = v.union([v.object({ status: v.literal('ok'), transaction }), failure])
const actions = {
  read: { operationId: 'points.account.read', input: read, output: readOutput },
  create: { operationId: 'points.program.create', input: create, output: createOutput },
  grant: { operationId: 'points.transaction.grant', input: grant, output: changeOutput },
  deduct: { operationId: 'points.transaction.deduct', input: deduct, output: changeOutput },
  reverse: { operationId: 'points.transaction.reverse', input: reverse, output: changeOutput },
} as const

/** A single transport dispatcher retains individually named business operations. */
export const contract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [read, create, grant, deduct, reverse]),
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const

/** Client and bootstrap share the validated command shape. */
export type PointsInput = v.InferOutput<typeof contract.input>
