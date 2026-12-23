import type { RepositoryFeatures } from './repository-definition.factory.ts'

export function repositoryFeatureEnabled(
  features: RepositoryFeatures | undefined,
  key: Exclude<keyof RepositoryFeatures, 'mergeTitle' | 'mergeMessage'>,
) {
  return features?.[key] ?? true
}

/** Only a new merge revision gets a publication message. Fast forwards keep the original. */
export function publicationMessage(
  features: RepositoryFeatures | undefined,
  proposal: { number: number; title: string; body?: string },
) {
  const title =
    features?.mergeTitle === 'MERGE_MESSAGE' ? 'Merge #' + proposal.number : proposal.title
  const message =
    features?.mergeMessage === 'PR_BODY'
      ? proposal.body
      : features?.mergeMessage === 'PR_TITLE'
        ? proposal.title
        : undefined
  return message ? title + '\n\n' + message : title
}
