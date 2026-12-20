import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'

const repositoryHit = v.object({
  id: v.string(),
  title: v.string(),
  kind: v.literal('repository'),
  ownerId: v.string(),
})

export const browseResourcesContract = {
  operationId: 'explore.resources.browse',
  authentication: 'required',
  input: v.object({
    subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(512)),
    after: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(512), v.regex(/^[^/]+$/))),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      repositories: v.array(repositoryHit),
      nextCursor: v.nullable(v.string()),
    }),
    v.object({ status: v.picklist(['unauthenticated', 'forbidden']) }),
  ]),
} as const satisfies OperationContract
