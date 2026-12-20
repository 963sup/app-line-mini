import * as v from 'valibot'
import { workKinds } from '../domain/repository-version-control-work-steps.service.ts'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const candidates = v.strictObject({
  kind: v.picklist(workKinds),
  steps: v.pipe(
    v.array(
      v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(128), v.regex(/^[^\p{Cc}\p{Cs}]+$/u)),
    ),
    v.maxLength(8),
  ),
})
/** Explicit one-shot read. Free-form prompts and caller-supplied document text are not accepted. */
export const suggestStepsContract = {
  operationId: 'repository.versionControl.suggestSteps',
  authentication: 'required',
  input: v.strictObject({
    subject: resourceFieldSchema,
    ownerId: resourceFieldSchema,
    repositoryId: v.pipe(v.string(), v.uuid()),
    branch: resourceFieldSchema,
    commitId: resourceFieldSchema,
    documentId: resourceFieldSchema,
    blockId: resourceFieldSchema,
  }),
  output: v.union([
    v.strictObject({ status: v.literal('ok'), ...candidates.entries }),
    v.object({
      status: v.picklist([
        'unauthenticated',
        'forbidden',
        'unavailable',
        'invalid-output',
        'stale',
      ]),
    }),
  ]),
} as const
