import type * as v from 'valibot'
import type { repositoryFeatureInput } from './repository-projection.schema.ts'
import type { RepositoryFeatures } from '../domain/repository-definition.factory.ts'
import { repositoryFeatureEnabled } from '../domain/repository-features.policy.ts'
type FeatureInput = {
  [K in keyof typeof repositoryFeatureInput]?: v.InferOutput<(typeof repositoryFeatureInput)[K]>
}
export function featurePatch(fields: FeatureInput) {
  const patch = {
    ...(fields.has_downloads !== undefined && { downloads: fields.has_downloads }),
    ...(fields.has_issues !== undefined && { issues: fields.has_issues }),
    ...(fields.has_wiki !== undefined && { wiki: fields.has_wiki }),
    ...(fields.has_projects !== undefined && { projects: fields.has_projects }),
    ...(fields.has_discussions !== undefined && { discussions: fields.has_discussions }),
    ...(fields.allow_forking !== undefined && { forking: fields.allow_forking }),
    ...(fields.allow_update_branch !== undefined && { updateBranch: fields.allow_update_branch }),
    ...(fields.allow_merge_commit !== undefined && { mergeCommit: fields.allow_merge_commit }),
    ...(fields.has_pull_requests !== undefined && { pullRequests: fields.has_pull_requests }),
  }
  return Object.keys(patch).length ? patch : undefined
}
export function repositoryFeatures(features?: RepositoryFeatures) {
  return {
    has_downloads: repositoryFeatureEnabled(features, 'downloads'),
    has_issues: repositoryFeatureEnabled(features, 'issues'),
    has_wiki: repositoryFeatureEnabled(features, 'wiki'),
    has_projects: repositoryFeatureEnabled(features, 'projects'),
    has_discussions: repositoryFeatureEnabled(features, 'discussions'),
    allow_forking: repositoryFeatureEnabled(features, 'forking'),
    allow_update_branch: repositoryFeatureEnabled(features, 'updateBranch'),
    allow_merge_commit: repositoryFeatureEnabled(features, 'mergeCommit'),
    has_pull_requests: repositoryFeatureEnabled(features, 'pullRequests'),
    has_pages: false,
  }
}
