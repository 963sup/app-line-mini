import { resourceFields } from '../../../../integrations/http/operation.ts'
import { wikiSlug, wikiVersion } from '../../domain/wiki.ts'
export function parse(input: unknown) {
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
