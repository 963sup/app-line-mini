import * as v from 'valibot'

const id = v.pipe(v.string(), v.minLength(1), v.maxLength(512), v.regex(/^[^/]+$/))
const date = v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/))
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const identity = v.pipe(v.string(), v.minLength(1), v.maxLength(2048))
const target = v.variant('kind', [
  v.object({ kind: v.literal('milestone'), repositoryId: id, milestoneId: id }),
  v.object({ kind: v.literal('project-date'), projectId: id, itemId: id, fieldId: id }),
])
const source = v.object({
  identity,
  ownerId: id,
  title: v.string(),
  dueOn: date,
  number: v.number(),
})
const delivery = v.object({ dueOn: date, deliveredAt: v.number(), read: v.boolean() })
const row = v.object({
  target,
  source,
  version,
  enabled: v.boolean(),
  delivery: v.nullable(delivery),
})
const actions = {
  list: {
    operationId: 'notification.sourceReminder.list',
    input: v.object({ subject: id, action: v.literal('list') }),
  },
  read: {
    operationId: 'notification.sourceReminder.read',
    input: v.object({ subject: id, target, action: v.literal('read') }),
  },
  subscribe: {
    operationId: 'notification.sourceReminder.subscribe',
    input: v.object({
      subject: id,
      target,
      action: v.literal('subscribe'),
      version,
      identity,
      dueOn: date,
    }),
  },
  cancel: {
    operationId: 'notification.sourceReminder.cancel',
    input: v.object({ subject: id, target, action: v.literal('cancel'), version }),
  },
  mark: {
    operationId: 'notification.sourceReminder.mark',
    input: v.object({
      subject: id,
      target,
      action: v.literal('mark'),
      version,
      deliveredAt: v.number(),
      dueOn: date,
    }),
  },
}
export const sourceReminderContract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [
    actions.list.input,
    actions.read.input,
    actions.subscribe.input,
    actions.cancel.input,
    actions.mark.input,
  ]),
  output: v.union([
    v.object({ status: v.literal('ok'), rows: v.array(row) }),
    v.object({ status: v.picklist(['not-found', 'forbidden', 'conflict', 'unauthenticated']) }),
  ]),
} as const
export type SourceReminderInput = v.InferOutput<typeof sourceReminderContract.input>
export type SourceReminderView = v.InferOutput<typeof row>
