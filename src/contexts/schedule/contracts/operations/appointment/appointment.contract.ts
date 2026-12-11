import * as v from 'valibot'

const id = v.pipe(
  v.string(),
  v.regex(/^[A-Za-z0-9_:.-]{1,128}$/),
  v.check((value) => value !== '.' && value !== '..'),
)
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const reference = { ownerId: id, repositoryId: id, id }
const expectedSubject = v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)))
const scope = { ...reference, repositoryId: v.optional(id), expectedSubject }
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const instant = v.pipe(v.number(), v.safeInteger())

const record = v.object({
  id,
  version,
  title,
  startsAt: instant,
  endsAt: instant,
  state: v.picklist(['scheduled', 'cancelled']),
})
const readFailure = v.object({
  status: v.picklist(['forbidden', 'unauthenticated', 'not-found', 'invalid']),
})
const writeFailure = v.object({
  status: v.picklist(['forbidden', 'unauthenticated', 'not-found', 'conflict', 'invalid']),
})
const scheduledOutput = v.union([
  v.object({
    status: v.literal('ok'),
    record: v.object({ ...record.entries, state: v.literal('scheduled') }),
  }),
  writeFailure,
])
const outputByAction = {
  read: v.union([v.object({ status: v.literal('ok'), record }), readFailure]),
  agenda: v.union([
    v.object({ status: v.literal('ok'), entries: v.array(v.object({ ...reference, record })) }),
    readFailure,
  ]),
  list: v.union([
    v.object({ status: v.literal('ok'), appointments: v.array(record) }),
    readFailure,
  ]),
  schedule: scheduledOutput,
  reschedule: scheduledOutput,
  cancel: v.union([
    v.object({
      status: v.literal('ok'),
      record: v.object({ ...record.entries, state: v.literal('cancelled') }),
    }),
    writeFailure,
  ]),
}

const actions = {
  read: {
    operationId: 'schedule.appointment.read',
    output: outputByAction.read,
    input: v.object({ ...scope, action: v.literal('read') }),
  },
  agenda: {
    operationId: 'schedule.appointment.agenda',
    output: outputByAction.agenda,
    input: v.object({
      action: v.literal('agenda'),
      expectedSubject,
      references: v.pipe(v.array(v.object(reference)), v.maxLength(30)),
    }),
  },
  list: {
    operationId: 'schedule.appointment.list',
    output: outputByAction.list,
    input: v.object({ action: v.literal('list'), expectedSubject }),
  },
  schedule: {
    operationId: 'schedule.appointment.schedule',
    output: outputByAction.schedule,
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
    output: outputByAction.reschedule,
    input: v.object({
      ...scope,
      action: v.literal('reschedule'),
      version,
      title: v.optional(title),
      startsAt: instant,
      endsAt: instant,
    }),
  },
  cancel: {
    operationId: 'schedule.appointment.cancel',
    output: outputByAction.cancel,
    input: v.object({ ...scope, action: v.literal('cancel'), version }),
  },
} as const

const input = v.variant('action', [
  actions.read.input,
  actions.agenda.input,
  actions.list.input,
  actions.schedule.input,
  actions.reschedule.input,
  actions.cancel.input,
])
export const contract = {
  authentication: 'required',
  actions,
  input,
  outputFor({ action }: { action: keyof typeof outputByAction }) {
    return outputByAction[action]
  },
  http: { method: 'POST', path: '/api/schedule/appointments', status: 200 },
} as const
