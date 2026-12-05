import { resourceFields } from '../../../../integrations/http/operation.ts'
import { wikiSlug, wikiVersion } from '../../domain/wiki.ts'
export function parse(input: unknown) {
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
