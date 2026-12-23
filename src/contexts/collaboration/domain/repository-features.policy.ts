import type { RepositoryFeatures } from './repository-definition.factory.ts'
export function repositoryFeatureEnabled(
  features: RepositoryFeatures | undefined,
  key: keyof RepositoryFeatures,
) {
  return features?.[key] ?? true
}
