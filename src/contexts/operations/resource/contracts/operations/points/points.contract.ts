import { resourceSegmentSchema } from '../../../../../../core/resource/input.ts'
import * as v from 'valibot'

/** Enterprise is the sole new issuer. An organization-only request is retained for legacy read compatibility. */
const org = v.pipe(resourceSegmentSchema, v.regex(/^organization:.+/))
const enterprise = v.pipe(
  resourceSegmentSchema,
  v.regex(/^enterprise:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i),
)
const name = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(120))
const reason = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const amount = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const transactionId = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const actor = { expectedSubject: resourceSegmentSchema }
const scope = { ...actor, enterpriseId: v.optional(enterprise), organizationId: v.optional(org) }
const target = { ...scope, userId: resourceSegmentSchema }
const adjustment = { ...target, requestId: v.pipe(v.string(), v.uuid()), amount, reason }
const list = v.object({ ...actor, action: v.literal('list') })
const read = v.object({
  ...target,
  action: v.literal('read'),
  balanceOnly: v.optional(v.boolean()),
  beforeVersion: v.optional(amount),
})
const create = v.object({ ...scope, action: v.literal('create'), name })
const authorize = v.object({
  ...actor,
  enterpriseId: enterprise,
  organizationId: org,
  action: v.literal('authorize'),
  enabled: v.boolean(),
  expectedVersion: version,
})
const grant = v.object({ ...adjustment, action: v.literal('grant') })
const deduct = v.object({ ...adjustment, action: v.literal('deduct') })
const reverse = v.object({ ...target, action: v.literal('reverse'), transactionId, reason })
const programFields = { name, createdAt: version, createdBy: resourceSegmentSchema }
const program = v.union([
  v.object({ enterpriseId: enterprise, ...programFields }),
  v.object({ organizationId: org, ...programFields }),
])
const accountFields = { userId: resourceSegmentSchema, balance: version, version }
const account = v.union([
  v.object({ enterpriseId: enterprise, ...accountFields }),
  v.object({ organizationId: org, ...accountFields }),
])
const transactionFields = {
  id: transactionId,
  userId: resourceSegmentSchema,
  actorId: resourceSegmentSchema,
  type: v.picklist(['grant', 'deduct', 'reverse']),
  delta: v.pipe(v.number(), v.safeInteger()),
  reason,
  balanceAfter: version,
  version: amount,
  occurredAt: version,
  reversalOf: v.optional(transactionId),
  financeIntentId: v.optional(v.union([v.pipe(v.string(), v.uuid()), transactionId])),
}
const transaction = v.union([
  v.object({
    enterpriseId: enterprise,
    sourceOrganizationId: v.optional(org),
    ...transactionFields,
  }),
  v.object({ organizationId: org, ...transactionFields }),
])
const authorization = v.object({
  enterpriseId: enterprise,
  organizationId: org,
  affiliationVersion: version,
  enabled: v.boolean(),
  version: amount,
  changedBy: resourceSegmentSchema,
  changedAt: version,
})
const failure = v.object({
  status: v.picklist(['unauthenticated', 'forbidden', 'invalid', 'conflict', 'not-found']),
})
const listOutput = v.union([
  v.object({
    status: v.literal('ok'),
    enterpriseIds: v.array(enterprise),
    legacyOrganizationIds: v.array(org),
  }),
  failure,
])
const readOutput = v.union([
  v.object({ status: v.literal('ok'), balance: v.nullable(version) }),
  v.object({
    status: v.literal('ok'),
    program: v.nullable(program),
    account: v.nullable(account),
    transactions: v.array(transaction),
    nextCursor: v.nullable(amount),
    canManage: v.boolean(),
    canGrant: v.boolean(),
    legacy: v.boolean(),
    budgetGoverned: v.optional(v.boolean()),
    members: v.array(resourceSegmentSchema),
    organizations: v.array(org),
    delegation: v.nullable(v.object({ enabled: v.boolean(), version })),
  }),
  failure,
])
const createOutput = v.union([v.object({ status: v.literal('ok'), program }), failure])
const authorizationOutput = v.union([v.object({ status: v.literal('ok'), authorization }), failure])
const changeOutput = v.union([
  v.object({ status: v.literal('ok'), transaction }),
  v.object({
    status: v.literal('ok'),
    receipt: v.object({
      id: transactionId,
      delta: v.pipe(v.number(), v.safeInteger()),
      sourceOrganizationId: v.optional(org),
      occurredAt: version,
    }),
  }),
  failure,
])
const actions = {
  list: { operationId: 'points.account.list', input: list, output: listOutput },
  read: { operationId: 'points.account.read', input: read, output: readOutput },
  create: { operationId: 'points.program.create', input: create, output: createOutput },
  authorize: {
    operationId: 'points.authorization.set',
    input: authorize,
    output: authorizationOutput,
  },
  grant: { operationId: 'points.transaction.grant', input: grant, output: changeOutput },
  deduct: { operationId: 'points.transaction.deduct', input: deduct, output: changeOutput },
  reverse: { operationId: 'points.transaction.reverse', input: reverse, output: changeOutput },
} as const

/** Named operations share one authenticated transport, never a client-provided balance. */
export const pointsContract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [list, read, create, authorize, grant, deduct, reverse]),
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const
export type PointsInput = v.InferOutput<typeof pointsContract.input>
