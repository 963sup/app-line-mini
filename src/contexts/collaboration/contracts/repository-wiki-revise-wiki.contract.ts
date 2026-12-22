import { resourceFieldSchema, resourceInputSchema } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { resourceFields } from '../../../core/resource/resource-input.core.ts'
import { wikiSlug, wikiVersion } from '../domain/repository-wiki.aggregate.ts'

function parseReviseWikiInput(input: unknown) {
  const { subject, repositoryId, slug } = resourceFields(input, ['subject', 'repositoryId', 'slug'])
  if (
    !input ||
    typeof input !== 'object' ||
    !('expectedVersion' in input) ||
    !('content' in input) ||
    typeof input.content !== 'string' ||
    !input.content.trim() ||
    input.content.length > 65536
  )
    throw new Error('Wiki 內容須在 1 至 65536 字元內')
  return {
    subject,
    repositoryId,
    slug: wikiSlug(slug),
    expectedVersion: wikiVersion(input.expectedVersion, 0),
    content: input.content,
  }
}

const inputSchema = resourceInputSchema(parseReviseWikiInput)
export const reviseWikiContract = {
  operationId: 'repository.wiki.revise',
  authentication: 'required',
  input: inputSchema({
    subject: resourceFieldSchema,
    repositoryId: resourceFieldSchema,
    slug: resourceFieldSchema,
  }),
  output: v.object({
    status: v.picklist(['ok', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
