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
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const amount = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const actor = { expectedSubject: id }
const root = { ...actor, enterpriseId }
const scope = {
  enterpriseId,
  organizationId: v.optional(organizationId),
  repositoryId: v.optional(id),
}
const child = { ...root, organizationId, repositoryId: v.optional(id) }
const requestId = v.pipe(v.string(), v.uuid())
const rootOnly = {
  ...root,
  organizationId: v.optional(v.never()),
  repositoryId: v.optional(v.never()),
}
const create = v.object({ ...rootOnly, action: v.literal('create'), amount, requestId })
const read = v.object({
  ...actor,
  ...scope,
  action: v.literal('read'),
  rateHistory: v.optional(v.boolean()),
})
const list = v.object({
  ...actor,
  enterpriseId,
  organizationId: v.optional(organizationId),
  repositoryId: v.optional(v.never()),
  affiliationVersion: v.optional(count),
  after: v.optional(v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))),
  action: v.literal('list'),
})
const adjust = v.object({
  ...rootOnly,
  action: v.literal('adjust'),
  amount,
  version: amount,
  requestId,
})
const rateFields = { points: amount, intervalMinutes: amount }
const setCheckoutRate = v.object({
  ...root,
  organizationId,
  repositoryId: id,
  action: v.literal('setCheckoutRate'),
  rate: v.nullable(v.object(rateFields)),
  version: amount,
  affiliationVersion: count,
  ownerGeneration: count,
  requestId,
})
const allocate = v.object({
  ...child,
  affiliationVersion: count,
  ownerGeneration: count,
  action: v.literal('allocate'),
  amount,
  version: count,
  parentVersion: amount,
  requestId,
})
const reclaim = v.object({
  ...child,
  affiliationVersion: count,
  ownerGeneration: count,
  action: v.literal('reclaim'),
  amount,
  version: amount,
  parentVersion: amount,
  requestId,
})
const historical = { ...child, affiliationVersion: count, ownerGeneration: count }
const readHistorical = v.object({ ...historical, action: v.literal('readHistorical') })
const recover = v.object({
  ...historical,
  action: v.literal('recover'),
  amount,
  version: amount,
  parentVersion: amount,
  requestId,
})
const failure = v.object({
  status: v.picklist(['unauthenticated', 'forbidden', 'invalid', 'not-found', 'conflict']),
})
const budgetRecord = v.object({
  ...scope,
  affiliationVersion: count,
  ownerGeneration: count,
  capacity: count,
  allocated: count,
  consumed: count,
  version: amount,
})
const readOutput = v.union([
  v.object({ status: v.literal('not-found'), affiliationVersion: count, ownerGeneration: count }),
  failure,
  v.object({
    status: v.literal('ok'),
    budget: budgetRecord,
    available: count,
    rateChanges: v.optional(
      v.array(
        v.object({
          actorId: v.string(),
          budgetVersion: amount,
          changedAt: count,
          rate: v.nullable(v.object(rateFields)),
        }),
      ),
    ),
    checkoutRate: v.optional(v.object({ ...rateFields, version: amount })),
  }),
])
const listOutput = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    records: v.array(v.object({ budget: budgetRecord, available: count })),
    nextCursor: v.nullable(v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))),
    parentVersion: amount,
  }),
])
const writeOutput = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    receipt: v.object({ requestId, budgetVersion: amount, parentVersion: v.optional(amount) }),
  }),
])
const actions = {
  create: { operationId: 'finance.budget.create', input: create, output: writeOutput },
  read: { operationId: 'finance.budget.read', input: read, output: readOutput },
  list: { operationId: 'finance.allocation.list', input: list, output: listOutput },
  setCheckoutRate: {
    operationId: 'finance.budget.setCheckoutRate',
    input: setCheckoutRate,
    output: writeOutput,
  },
  adjust: { operationId: 'finance.budget.adjust', input: adjust, output: writeOutput },
  allocate: { operationId: 'finance.allocation.allocate', input: allocate, output: writeOutput },
  reclaim: { operationId: 'finance.allocation.reclaim', input: reclaim, output: writeOutput },
  readHistorical: {
    operationId: 'finance.allocation.readHistorical',
    input: readHistorical,
    output: readOutput,
  },
  recover: { operationId: 'finance.allocation.recover', input: recover, output: writeOutput },
} as const

/** Budget capacity is a positive integer Points limit, not an issued balance. */
export const contract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [
    create,
    read,
    list,
    adjust,
    setCheckoutRate,
    allocate,
    reclaim,
    readHistorical,
    recover,
  ]),
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const
export type BudgetInput = v.InferOutput<typeof contract.input>
