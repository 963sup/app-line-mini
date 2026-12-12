import * as v from 'valibot'

const id = v.pipe(
  v.string(),
  v.regex(/^[A-Za-z0-9_:.-]{1,128}$/),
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
const read = v.object({ ...actor, ...scope, action: v.literal('read') })
const adjust = v.object({
  ...rootOnly,
  action: v.literal('adjust'),
  amount,
  version: amount,
  requestId,
})
const allocate = v.object({
  ...child,
  action: v.literal('allocate'),
  amount,
  version: count,
  parentVersion: amount,
  requestId,
})
const reclaim = v.object({
  ...child,
  action: v.literal('reclaim'),
  amount,
  version: amount,
  parentVersion: amount,
  requestId,
})
const failure = v.object({
  status: v.picklist(['unauthenticated', 'forbidden', 'invalid', 'not-found', 'conflict']),
})
const readOutput = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    budget: v.object({
      ...scope,
      affiliationVersion: count,
      ownerGeneration: count,
      capacity: count,
      allocated: count,
      consumed: count,
      version: amount,
    }),
    available: count,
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
  adjust: { operationId: 'finance.budget.adjust', input: adjust, output: writeOutput },
  allocate: { operationId: 'finance.allocation.allocate', input: allocate, output: writeOutput },
  reclaim: { operationId: 'finance.allocation.reclaim', input: reclaim, output: writeOutput },
} as const

/** Budget capacity is a positive integer Points limit, not an issued balance. */
export const contract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [create, read, adjust, allocate, reclaim]),
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const
export type BudgetInput = v.InferOutput<typeof contract.input>
