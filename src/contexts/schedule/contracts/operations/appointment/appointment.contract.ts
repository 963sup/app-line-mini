import * as v from 'valibot'

const id = v.pipe(
  v.string(),
  v.regex(/^[A-Za-z0-9_:.-]{1,128}$/),
  v.check((value) => value !== '.' && value !== '..'),
)
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const scope = {
  ownerId: id,
  repositoryId: id,
  id,
  expectedSubject: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))),
}
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const instant = v.pipe(v.number(), v.safeInteger())

const actions = {
  read: {
    operationId: 'schedule.appointment.read',
    input: v.object({ ...scope, action: v.literal('read') }),
  },
  schedule: {
    operationId: 'schedule.appointment.schedule',
    input: v.object({
      ...scope,
      action: v.literal('schedule'),
      title,
      startsAt: instant,
      endsAt: instant,
    }),
  },
  reschedule: {
    operationId: 'schedule.appointment.reschedule',
    input: v.object({
      ...scope,
      action: v.literal('reschedule'),
      version,
      startsAt: instant,
      endsAt: instant,
    }),
  },
  cancel: {
    operationId: 'schedule.appointment.cancel',
    input: v.object({ ...scope, action: v.literal('cancel'), version }),
  },
} as const

const input = v.variant('action', [
  actions.read.input,
  actions.schedule.input,
  actions.reschedule.input,
  actions.cancel.input,
])
const record = v.object({
  id,
  version,
  title,
  startsAt: instant,
  endsAt: instant,
  state: v.picklist(['scheduled', 'cancelled']),
})

export const contract = {
  authentication: 'required',
  actions,
  input,
  output: v.union([
    v.object({ status: v.literal('ok'), record: v.optional(record) }),
    v.object({
      status: v.picklist(['forbidden', 'unauthenticated', 'invalid', 'conflict', 'not-found']),
    }),
  ]),
  http: { method: 'POST', path: '/api/schedule/appointments', status: 200 },
} as const
