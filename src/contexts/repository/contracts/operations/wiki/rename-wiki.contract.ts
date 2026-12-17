import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import {
  resourceFieldSchema as field,
  parsedResourceInput,
  resourceFields,
} from '../../../../../core/resource/input.ts'
import { wikiSlug, wikiVersion } from '../../../domain/wiki/wiki.ts'

function parseRenameWikiInput(input: unknown) {
  const { subject, repositoryId, slug, newSlug } = resourceFields(input, [
    'subject',
    'repositoryId',
    'slug',
    'newSlug',
  ])
  if (!input || typeof input !== 'object' || !('expectedPathVersion' in input))
    throw new Error('缺少路徑版本')
  return {
    subject,
    repositoryId,
    slug: wikiSlug(slug),
    newSlug: wikiSlug(newSlug),
    expectedPathVersion: wikiVersion(input.expectedPathVersion, 0),
  }
}

export const contract = {
  operationId: 'repository.wiki.rename',
  authentication: 'required',
  input: parsedResourceInput(
    { subject: field, repositoryId: field, slug: field, newSlug: field },
    parseRenameWikiInput,
  ),
  output: v.object({
    status: v.picklist(['ok', 'invalid', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
