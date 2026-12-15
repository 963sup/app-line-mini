import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'

const id = v.pipe(v.string(), v.nonEmpty(), v.maxLength(512), v.regex(/^[^/]+$/))
const revision = v.pipe(v.string(), v.maxLength(40))
export const contract = {
  operationId: 'repository.insights.awaitChange',
  authentication: 'required',
  input: v.strictObject({
    subject: id,
    id,
    channel: v.picklist([
      'collaboration',
      'versions',
      'actions',
      'traffic',
      'activity',
      'metadata',
      'projects',
      'repositories',
    ]),
    since: v.optional(revision),
  }),
  output: v.union([
    v.object({ status: v.literal('ok'), revision }),
    v.object({ status: v.picklist(['forbidden', 'unauthenticated']) }),
  ]),
} as const satisfies OperationContract
export type ChangeRequest = v.InferOutput<typeof contract.input>
