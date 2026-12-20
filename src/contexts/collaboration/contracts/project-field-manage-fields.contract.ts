import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

const fieldId = v.pipe(v.string(), v.regex(/^[a-z0-9-]{1,128}$/i))
const documentId = v.pipe(v.string(), v.regex(/^[a-z0-9_-]{1,128}$/i))
const name = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(128))
const value = v.nullable(v.union([v.pipe(v.string(), v.maxLength(512)), v.number()]))
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

const definition = {
  id: fieldId,
  name,
  role: v.optional(v.literal('status')),
  defaultOptionId: v.optional(v.nullable(fieldId)),
  kind: v.picklist(['text', 'number', 'date', 'single-select', 'iteration']),
  options: v.pipe(
    v.array(
      v.object({
        id: fieldId,
        name,
        startOn: v.optional(v.string()),
        endOn: v.optional(v.string()),
      }),
    ),
    v.maxLength(50),
  ),
}
export const projectFieldSchema = v.object({
  ...definition,
  version: v.pipe(version, v.minValue(1)),
})

export const projectFieldValueSchema = v.object({ fieldId, value, version })

const target = { subject: resourceFieldSchema, projectId: documentId }
const create = {
  operationId: 'project.field.create',
  input: v.object({ action: v.literal('create'), ...target, field: v.object(definition) }),
} as const

const update = {
  operationId: 'project.field.update',
  input: v.object({
    action: v.literal('update'),
    ...target,
    fieldId,
    name,
    options: definition.options,
    defaultOptionId: definition.defaultOptionId,
    removeOptionIds: v.optional(v.pipe(v.array(fieldId), v.maxLength(50))),
    expectedVersion: version,
  }),
} as const

const deleteField = {
  operationId: 'project.field.delete',
  input: v.object({ action: v.literal('delete'), ...target, fieldId, expectedVersion: version }),
} as const

const setValue = {
  operationId: 'project.field.setValue',
  input: v.object({
    action: v.literal('setValue'),
    ...target,
    itemId: documentId,
    fieldId,
    value,
    expectedVersion: version,
  }),
} as const

export const manageFieldsContract = {
  authentication: 'required',
  actions: { create, update, delete: deleteField, setValue },
  input: v.variant('action', [create.input, update.input, deleteField.input, setValue.input]),
  output: v.object({
    status: v.picklist(['ok', 'conflict', 'forbidden', 'not-found', 'unauthenticated']),
  }),
} as const
