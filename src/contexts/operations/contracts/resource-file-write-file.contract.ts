import * as v from 'valibot'
import { parseWriteFileInput } from './resource-write-file-input.schema.ts'

function fileInput(action: 'create' | 'revise') {
  return v.pipe(
    v.instance(FormData),
    v.check((value) => value.get('action') === action),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      try {
        return parseWriteFileInput(dataset.value)
      } catch {
        addIssue({ message: '無效的檔案操作' })
        return NEVER
      }
    }),
  )
}

const output = v.union([
  v.object({
    status: v.literal('ok'),
    fileId: v.string(),
    revisionId: v.string(),
    version: v.number(),
  }),
  v.object({
    status: v.picklist(['invalid', 'conflict', 'forbidden', 'not-found', 'unauthenticated']),
  }),
])

const actions = {
  create: {
    operationId: 'content.file.create',
    input: fileInput('create'),
  },
  revise: {
    operationId: 'content.file.revise',
    input: fileInput('revise'),
  },
}

export const writeFileContract = {
  authentication: 'required',
  actions,
  input: v.union([actions.create.input, actions.revise.input]),
  output: output,
} as const
