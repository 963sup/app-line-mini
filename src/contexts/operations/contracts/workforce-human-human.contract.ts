import * as v from 'valibot'

const id = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const time = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(8.64e15))
const scope = {
  ownerId: v.pipe(v.string(), v.regex(/^[^/\s]{1,160}$/)),
  repositoryId: v.pipe(v.string(), v.uuid()),
  expectedOwnerGeneration: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  expectedSubject: v.pipe(v.string(), v.nonEmpty()),
}
const command = { ...scope, requestId: v.pipe(v.string(), v.uuid()) }
const period = { from: time, until: time }
const reason = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(500))
const row = v.object({
  id,
  subject: v.string(),
  kind: v.picklist(['movement', 'break', 'correction', 'leave']),
  from: time,
  until: v.optional(time),
  reason: v.optional(reason),
  sessionId: v.optional(id),
  status: v.picklist(['open', 'closed', 'pending', 'approved', 'rejected', 'cancelled']),
  requestedAt: time,
  requiresArrival: v.optional(v.literal(true)),
  destination: v.optional(
    v.object({ ownerId: v.string(), repositoryId: v.string(), ownerGeneration: v.number() }),
  ),
  decidedAt: v.optional(time),
  decidedBy: v.optional(v.string()),
})
const failure = v.object({
  status: v.picklist(['conflict', 'forbidden', 'invalid', 'unauthenticated']),
})
const change = v.union([failure, v.object({ status: v.literal('ok'), id })])
const list = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    rows: v.array(
      v.object({
        ...row.entries,
        availableReviewActions: v.array(
          v.picklist([
            'approveLeave',
            'rejectLeave',
            'cancelLeave',
            'approveCorrection',
            'rejectCorrection',
            'cancelCorrection',
          ]),
        ),
      }),
    ),
    canManage: v.boolean(),
    archived: v.boolean(),
    organization: v.boolean(),
  }),
])
const actions = {
  list: {
    operationId: 'resource.human.list',
    input: v.strictObject({ ...scope, action: v.literal('list') }),
    output: list,
  },
  startMovement: {
    operationId: 'resource.human.startMovement',
    input: v.strictObject({ ...command, action: v.literal('startMovement') }),
    output: change,
  },
  cancelMovement: {
    operationId: 'resource.human.cancelMovement',
    input: v.strictObject({ ...command, action: v.literal('cancelMovement'), targetId: id }),
    output: change,
  },
  endMovement: {
    operationId: 'resource.human.endMovement',
    input: v.strictObject({ ...command, action: v.literal('endMovement'), targetId: id }),
    output: change,
  },
  startBreak: {
    operationId: 'resource.human.startBreak',
    input: v.strictObject({ ...command, action: v.literal('startBreak') }),
    output: change,
  },
  endBreak: {
    operationId: 'resource.human.endBreak',
    input: v.strictObject({ ...command, action: v.literal('endBreak'), targetId: id }),
    output: change,
  },
  requestLeave: {
    operationId: 'resource.human.requestLeave',
    input: v.strictObject({ ...command, action: v.literal('requestLeave'), ...period, reason }),
    output: change,
  },
  correctParticipation: {
    operationId: 'resource.human.correctParticipation',
    input: v.strictObject({
      ...command,
      action: v.literal('correctParticipation'),
      ...period,
      reason,
      sessionId: v.optional(id),
    }),
    output: change,
  },
  approveLeave: {
    operationId: 'resource.human.approveLeave',
    input: v.strictObject({ ...command, action: v.literal('approveLeave'), targetId: id }),
    output: change,
  },
  rejectLeave: {
    operationId: 'resource.human.rejectLeave',
    input: v.strictObject({ ...command, action: v.literal('rejectLeave'), targetId: id }),
    output: change,
  },
  cancelLeave: {
    operationId: 'resource.human.cancelLeave',
    input: v.strictObject({ ...command, action: v.literal('cancelLeave'), targetId: id }),
    output: change,
  },
  approveCorrection: {
    operationId: 'resource.human.approveCorrection',
    input: v.strictObject({ ...command, action: v.literal('approveCorrection'), targetId: id }),
    output: change,
  },
  rejectCorrection: {
    operationId: 'resource.human.rejectCorrection',
    input: v.strictObject({ ...command, action: v.literal('rejectCorrection'), targetId: id }),
    output: change,
  },
  cancelCorrection: {
    operationId: 'resource.human.cancelCorrection',
    input: v.strictObject({ ...command, action: v.literal('cancelCorrection'), targetId: id }),
    output: change,
  },
}
const input = v.variant('action', [
  actions.list.input,
  actions.startMovement.input,
  actions.cancelMovement.input,
  actions.endMovement.input,
  actions.startBreak.input,
  actions.endBreak.input,
  actions.requestLeave.input,
  actions.correctParticipation.input,
  actions.approveLeave.input,
  actions.rejectLeave.input,
  actions.cancelLeave.input,
  actions.approveCorrection.input,
  actions.rejectCorrection.input,
  actions.cancelCorrection.input,
])
export type HumanInput = v.InferOutput<typeof input>
export type HumanRecord = v.InferOutput<typeof row>
export const humanContract = {
  authentication: 'required',
  actions,
  input,
  outputFor(data: HumanInput) {
    return data.action === 'list' ? list : change
  },
} as const
