import * as v from 'valibot'
import { workKinds } from '../../../domain/commits/work-steps.ts'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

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
export const contract = {
  operationId: 'repository.versionControl.suggestSteps',
  authentication: 'required',
  input: v.strictObject({
    subject: id,
    ownerId: id,
    repositoryId: v.pipe(v.string(), v.uuid()),
    branch: id,
    commitId: id,
    documentId: id,
    blockId: id,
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
