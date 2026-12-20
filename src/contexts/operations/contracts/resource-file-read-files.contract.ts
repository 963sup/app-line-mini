import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

const scope = { subject: resourceFieldSchema, repositoryId: resourceFieldSchema }
const fileId = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const failure = v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) })
const summary = { id: v.string(), fileId: v.string(), version: v.number(), title: v.string() }
const listOutput = v.union([
  v.object({
    status: v.literal('ok'),
    files: v.array(v.object(summary)),
    revisions: v.optional(v.undefined()),
  }),
  failure,
])
const historyOutput = v.union([
  v.object({
    status: v.literal('ok'),
    files: v.optional(v.undefined()),
    revisions: v.array(
      v.object({
        ...summary,
        content: v.optional(v.string()),
        file: v.optional(
          v.object({
            path: v.string(),
            name: v.string(),
            size: v.number(),
            sha256: v.string(),
          }),
        ),
      }),
    ),
  }),
  failure,
])

const actions = {
  list: {
    operationId: 'content.file.list',
    input: v.object({ ...scope, fileId: v.optional(v.undefined()) }),
    output: listOutput,
  },
  history: {
    operationId: 'content.file.history',
    input: v.object({ ...scope, fileId }),
    output: historyOutput,
  },
}

export const readFilesContract = {
  authentication: 'required',
  actions,
  input: v.union([actions.list.input, actions.history.input]),
  outputFor(input: { fileId?: string }) {
    return input.fileId === undefined ? listOutput : historyOutput
  },
} as const
