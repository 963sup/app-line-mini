import * as v from 'valibot'

const id = v.pipe(
  v.string(),
  v.regex(/^[A-Za-z0-9_:.-]{1,128}$/),
  v.check((value) => value !== '.' && value !== '..'),
)
const scope = {
  subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
  ownerId: id,
  repositoryId: id,
}
const target = { ...scope, id }
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const date = v.nullable(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/u)))

const actions = {
  listEvent: {
    operationId: 'schedule.calendarEvent.list',
    input: v.object({
      ...scope,
      cursor: v.optional(id),
      kind: v.literal('event'),
      action: v.literal('list'),
    }),
  },
  createEvent: {
    operationId: 'schedule.calendarEvent.create',
    input: v.object({
      ...target,
      title,
      date,
      kind: v.literal('event'),
      action: v.literal('create'),
    }),
  },
  rescheduleEvent: {
    operationId: 'schedule.calendarEvent.reschedule',
    input: v.object({
      ...target,
      title,
      date,
      expectedTitle: title,
      expectedDate: date,
      kind: v.literal('event'),
      action: v.literal('reschedule'),
    }),
  },
  cancelEvent: {
    operationId: 'schedule.calendarEvent.cancel',
    input: v.object({
      ...target,
      kind: v.literal('event'),
      action: v.literal('cancel'),
    }),
  },
  listReminder: {
    operationId: 'schedule.reminder.list',
    input: v.object({
      ...scope,
      cursor: v.optional(id),
      kind: v.literal('reminder'),
      action: v.literal('list'),
    }),
  },
  createReminder: {
    operationId: 'schedule.reminder.create',
    input: v.object({
      ...target,
      title,
      date,
      kind: v.literal('reminder'),
      action: v.literal('create'),
    }),
  },
  rescheduleReminder: {
    operationId: 'schedule.reminder.reschedule',
    input: v.object({
      ...target,
      title,
      date,
      expectedTitle: title,
      expectedDate: date,
      kind: v.literal('reminder'),
      action: v.literal('reschedule'),
    }),
  },
  cancelReminder: {
    operationId: 'schedule.reminder.cancel',
    input: v.object({
      ...target,
      kind: v.literal('reminder'),
      action: v.literal('cancel'),
    }),
  },
  completeReminder: {
    operationId: 'schedule.reminder.complete',
    input: v.object({
      ...target,
      kind: v.literal('reminder'),
      action: v.literal('complete'),
    }),
  },
}

export const contract = {
  authentication: 'required',
  actions,
  input: v.union([
    actions.listEvent.input,
    actions.createEvent.input,
    actions.rescheduleEvent.input,
    actions.cancelEvent.input,
    actions.listReminder.input,
    actions.createReminder.input,
    actions.rescheduleReminder.input,
    actions.cancelReminder.input,
    actions.completeReminder.input,
  ]),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      rows: v.array(v.object({ id, title, date, completed: v.boolean() })),
      nextCursor: v.nullable(id),
      canWrite: v.boolean(),
    }),
    v.object({
      status: v.picklist([
        'ok',
        'invalid',
        'forbidden',
        'not-found',
        'conflict',
        'unauthenticated',
      ]),
    }),
  ]),
} as const

export type CalendarEntryOperation = v.InferOutput<typeof contract.input>
