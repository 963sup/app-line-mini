import { resourceFields } from '../../../core/resource/resource-input.core.ts'
import { wikiSlug, wikiVersion } from '../domain/repository-wiki.aggregate.ts'

export function parseReadWikiInput(input: unknown) {
  const { subject, repositoryId } = resourceFields(input, ['subject', 'repositoryId'])
  const slug =
    input && typeof input === 'object' && 'slug' in input && input.slug !== undefined
      ? wikiSlug(input.slug)
      : undefined
  const version =
    input && typeof input === 'object' && 'version' in input && input.version !== undefined
      ? wikiVersion(input.version, 1)
      : undefined
  if (!slug && version !== undefined) throw new Error('缺少 Wiki 路徑')
  return { subject, repositoryId, slug, version }
}
