import { resourceSegmentSchema } from '../../../core/resource/resource-input.core.ts'
import * as v from 'valibot'
import {
  budgetGeneration,
  budgetScope,
  count,
  enterpriseId,
  organizationId,
  positiveInteger,
  uuid,
} from './resource-budget-scope.schema.ts'

const actor = { expectedSubject: resourceSegmentSchema }
const root = { ...actor, enterpriseId }
const child = { ...root, organizationId, repositoryId: v.optional(resourceSegmentSchema) }
const rootOnly = {
  ...root,
  organizationId: v.optional(v.never()),
  repositoryId: v.optional(v.never()),
}
const create = v.object({
  ...rootOnly,
  action: v.literal('create'),
  amount: positiveInteger,
  requestId: uuid,
})
const read = v.object({
  ...actor,
  ...budgetScope,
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
  amount: positiveInteger,
  version: positiveInteger,
  requestId: uuid,
})
const rateFields = { points: positiveInteger, intervalMinutes: positiveInteger }
const setCheckoutRate = v.object({
  ...root,
  organizationId,
  repositoryId: resourceSegmentSchema,
  action: v.literal('setCheckoutRate'),
  rate: v.nullable(v.object(rateFields)),
  version: positiveInteger,
  ...budgetGeneration,
  requestId: uuid,
})
const allocate = v.object({
  ...child,
  ...budgetGeneration,
  action: v.literal('allocate'),
  amount: positiveInteger,
  version: count,
  parentVersion: positiveInteger,
  requestId: uuid,
})
const reclaim = v.object({
  ...child,
  ...budgetGeneration,
  action: v.literal('reclaim'),
  amount: positiveInteger,
  version: positiveInteger,
  parentVersion: positiveInteger,
  requestId: uuid,
})
const historical = { ...child, ...budgetGeneration }
const readHistorical = v.object({ ...historical, action: v.literal('readHistorical') })
const recover = v.object({
  ...historical,
  action: v.literal('recover'),
  amount: positiveInteger,
  version: positiveInteger,
  parentVersion: positiveInteger,
  requestId: uuid,
})
const failure = v.object({
  status: v.picklist(['unauthenticated', 'forbidden', 'invalid', 'not-found', 'conflict']),
})
const budgetRecord = v.object({
  ...budgetScope,
  ...budgetGeneration,
  capacity: count,
  allocated: count,
  consumed: count,
  version: positiveInteger,
})
const readOutput = v.union([
  v.object({ status: v.literal('not-found'), ...budgetGeneration }),
  failure,
  v.object({
    status: v.literal('ok'),
    budget: budgetRecord,
    available: count,
    rateChanges: v.optional(
      v.array(
        v.object({
          actorId: v.string(),
          budgetVersion: positiveInteger,
          changedAt: count,
          rate: v.nullable(v.object(rateFields)),
        }),
      ),
    ),
    checkoutRate: v.optional(v.object({ ...rateFields, version: positiveInteger })),
  }),
])
const listOutput = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    records: v.array(v.object({ budget: budgetRecord, available: count })),
    nextCursor: v.nullable(v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))),
    parentVersion: positiveInteger,
  }),
])
const writeOutput = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    receipt: v.object({
      requestId: uuid,
      budgetVersion: positiveInteger,
      parentVersion: v.optional(positiveInteger),
    }),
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
export const budgetContract = {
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
export type BudgetInput = v.InferOutput<typeof budgetContract.input>
