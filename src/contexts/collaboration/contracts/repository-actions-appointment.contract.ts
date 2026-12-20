import * as v from 'valibot'
import { asciiResourceIdSchema } from '../../../core/resource/resource-input.core.ts'

const subject = v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))
const time = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(8.64e15))
const key = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const scope = {
  subject,
  ownerId: asciiResourceIdSchema,
  repositoryId: v.pipe(v.string(), v.uuid()),
}
const appointmentRow = v.object({
  id: key,
  operation: v.literal('project.task.create'),
  title,
  scheduledAt: time,
  createdAt: time,
  status: v.picklist(['pending', 'succeeded', 'rejected', 'cancelled']),
  finishedAt: v.optional(time),
  result: v.optional(v.picklist(['ok', 'invalid', 'forbidden', 'not-found', 'conflict'])),
})
const generation = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const failure = v.object({
  status: v.picklist(['forbidden', 'not-found', 'invalid', 'conflict', 'unauthenticated']),
})
const changed = v.union([failure, v.object({ status: v.literal('ok'), row: appointmentRow })])
const actions = {
  list: {
    operationId: 'repository.appointment.list',
    input: v.strictObject({ ...scope, action: v.literal('list'), cursor: v.optional(key) }),
    output: v.union([
      failure,
      v.object({
        status: v.literal('ok'),
        rows: v.array(appointmentRow),
        nextCursor: v.nullable(key),
        canWrite: v.boolean(),
        ownerGeneration: generation,
      }),
    ]),
  },
  create: {
    operationId: 'repository.appointment.create',
    input: v.strictObject({
      ...scope,
      action: v.literal('create'),
      expectedOwnerGeneration: generation,
      requestId: v.pipe(v.string(), v.uuid()),
      operation: v.literal('project.task.create'),
      title,
      scheduledAt: time,
    }),
    output: changed,
  },
  cancel: {
    operationId: 'repository.appointment.cancel',
    input: v.strictObject({
      ...scope,
      action: v.literal('cancel'),
      expectedOwnerGeneration: generation,
      id: key,
    }),
    output: changed,
  },
} as const
export const appointmentContract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [actions.list.input, actions.create.input, actions.cancel.input]),
  outputFor(input: { action: keyof typeof actions }) {
    return actions[input.action].output
  },
} as const
export type AppointmentInput = v.InferOutput<typeof appointmentContract.input>
