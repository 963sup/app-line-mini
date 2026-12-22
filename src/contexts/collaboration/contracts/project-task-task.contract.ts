import { isAsciiResourceId } from '../../../core/resource/resource-input.core.ts'
import * as v from 'valibot'

const asciiResourceIdSchema = v.custom<string>(isAsciiResourceId)

const date = v.nullable(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/u)))
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const owner = {
  subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
  ownerId: asciiResourceIdSchema,
}
const scope = { ...owner, repositoryId: v.optional(asciiResourceIdSchema) }
const target = { ...scope, id: asciiResourceIdSchema }
const personalTask = {
  ...owner,
  id: asciiResourceIdSchema,
  repositoryId: v.optional(v.undefined()),
}
const failure = v.object({
  status: v.picklist(['invalid', 'forbidden', 'not-found', 'conflict', 'unauthenticated']),
})
const changed = v.union([v.object({ status: v.literal('ok') }), failure])
const listed = v.union([
  v.object({
    status: v.literal('ok'),
    rows: v.array(v.object({ id: v.string(), title: v.string(), date, completed: v.boolean() })),
    nextCursor: v.nullable(v.string()),
    canWrite: v.boolean(),
  }),
  failure,
])

const actions = {
  list: {
    operationId: 'project.task.list',
    input: v.object({
      ...scope,
      action: v.literal('list'),
      cursor: v.optional(asciiResourceIdSchema),
    }),
    output: listed,
  },
  create: {
    operationId: 'project.task.create',
    input: v.object({ ...target, action: v.literal('create'), title, date }),
    output: changed,
  },
  edit: {
    operationId: 'project.task.edit',
    input: v.object({
      ...target,
      action: v.literal('edit'),
      title,
      date,
      expectedTitle: title,
      expectedDate: date,
    }),
    output: changed,
  },
  complete: {
    operationId: 'project.task.complete',
    input: v.object({ ...target, action: v.literal('complete') }),
    output: changed,
  },
  'move-to-project': {
    operationId: 'project.task.moveToProject',
    input: v.object({
      ...personalTask,
      action: v.literal('move-to-project'),
      projectId: asciiResourceIdSchema,
      dateFieldId: v.nullable(asciiResourceIdSchema),
      expectedTitle: title,
      expectedDate: date,
    }),
    output: v.union([v.object({ status: v.literal('ok'), itemId: v.string() }), failure]),
  },
  reopen: {
    operationId: 'project.task.reopen',
    input: v.object({ ...personalTask, action: v.literal('reopen') }),
    output: changed,
  },
  delete: {
    operationId: 'project.task.delete',
    input: v.object({ ...personalTask, action: v.literal('delete') }),
    output: changed,
  },
} as const

export const taskContract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [
    actions.list.input,
    actions.create.input,
    actions.edit.input,
    actions.complete.input,
    actions['move-to-project'].input,
    actions.reopen.input,
    actions.delete.input,
  ]),
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const

export type TaskRequest = v.InferOutput<typeof taskContract.input>
/** One authorized row shared by the list and the move confirmation. */
export type TaskRow = Extract<v.InferOutput<typeof listed>, { status: 'ok' }>['rows'][number]
