import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

const documentId = v.pipe(v.string(), v.regex(/^[a-z0-9_-]{1,128}$/i))
const target = {
  subject: resourceFieldSchema,
  projectId: documentId,
  itemId: documentId,
  expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
}
const edit = {
  operationId: 'project.projectItem.editDraft',
  input: v.object({
    action: v.literal('edit'),
    ...target,
    title: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(512)),
    body: v.pipe(v.string(), v.maxLength(8192)),
  }),
} as const
const remove = {
  operationId: 'project.projectItem.deleteDraft',
  input: v.object({ action: v.literal('delete'), ...target }),
} as const
export const manageDraftContract = {
  authentication: 'required',
  actions: { edit, delete: remove },
  input: v.variant('action', [edit.input, remove.input]),
  output: v.object({
    status: v.picklist(['ok', 'conflict', 'forbidden', 'not-found', 'unauthenticated']),
  }),
} as const
