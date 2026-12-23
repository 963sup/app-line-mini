import { repositoryPaths } from './repository-path.schema.ts'

import { repositoryFeatureEnabled } from '../domain/repository-definition.factory.ts'
import type { RepositoryFeatures } from '../domain/repository-definition.factory.ts'
import * as v from 'valibot'
import {
  isOrganizationId,
  organizationOwner,
  organizationOwnerIdentity,
  publicUser,
  publicUserIdentity,
} from '../../governance/contracts/organization-public.api.ts'
import { repositoryRoles } from './repository-role.schema.ts'

export { repositoryPaths } from './repository-path.schema.ts'

export {
  publicUser,
  publicUserIdentity,
} from '../../governance/contracts/organization-public.api.ts'

/** The directory and activity projections disclose only fields present in the authorized source row. */
export const repositoryProjectionFields = {
  id: v.string(),
  name: v.string(),
  capabilities: v.optional(
    v.object({
      ownerSettings: v.boolean(),
      canWrite: v.boolean(),
      canManageAccess: v.boolean(),
      canMaintainSettings: v.boolean(),
    }),
  ),
  collaborationRole: v.optional(v.picklist(repositoryRoles)),
  address: v.optional(v.string()),
  addressRadiusMeters: v.optional(v.number()),
  additionalSites: v.optional(
    v.array(
      v.object({
        address: v.string(),
        addressCenter: v.string(),
        addressRadiusMeters: v.optional(v.number()),
      }),
    ),
  ),
  addressCenter: v.optional(v.string()),
  description: v.optional(v.string()),
  homepage: v.optional(v.string()),
  modifiedAt: v.optional(v.number()),
  viewGeneration: v.optional(v.string()),
  governanceVersion: v.optional(v.number()),
  features: v.optional(
    v.object({
      issues: v.optional(v.boolean()),
      projects: v.optional(v.boolean()),
      wiki: v.optional(v.boolean()),
      discussions: v.optional(v.boolean()),
      forking: v.optional(v.boolean()),
      updateBranch: v.optional(v.boolean()),
      mergeCommit: v.optional(v.boolean()),
      pullRequests: v.optional(v.boolean()),
    }),
  ),
  summaryOnly: v.optional(v.literal(true)),
  visibility: v.optional(v.object({ visible: v.boolean(), version: v.number() })),
  archived: v.optional(v.literal(true)),
}

export const repositoryIdentityFields = {
  id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1500)),
  node_id: v.string(),
  name: v.string(),
  owner: v.union([publicUser, organizationOwner]),
  full_name: v.string(),
  html_url: v.string(),
  url: v.string(),
  collaborators_url: v.string(),
  issues_url: v.string(),
  issue_comment_url: v.string(),
  pulls_url: v.string(),
  forks_url: v.string(),
  branches_url: v.string(),
  commits_url: v.string(),
  contents_url: v.string(),
  compare_url: v.string(),
  tags_url: v.string(),
  contributors_url: v.string(),
  stargazers_url: v.string(),
  subscribers_url: v.string(),
  archive_url: v.string(),
  assignees_url: v.string(),
  comments_url: v.string(),
  deployments_url: v.string(),
  downloads_url: v.string(),
  events_url: v.string(),
  hooks_url: v.string(),
  issue_events_url: v.string(),
  languages_url: v.string(),
  merges_url: v.string(),
  notifications_url: v.string(),
  releases_url: v.string(),
  statuses_url: v.string(),
  subscription_url: v.string(),
  teams_url: v.string(),
  labels_url: v.string(),
  milestones_url: v.string(),
}
export const minimalRepository = v.object({
  ...repositoryIdentityFields,
  private: v.boolean(),
  description: v.nullable(v.string()),
  fork: v.boolean(),
})
export const organizationRepositoryFields = {
  ...repositoryIdentityFields,
  owner: organizationOwner,
}
export function repositoryOwner(request: Request, ownerId: string, login: string) {
  return isOrganizationId(ownerId)
    ? organizationOwnerIdentity(request, ownerId, login)
    : publicUserIdentity(request, login, ownerId)
}
export function organizationRepositoryIdentity(
  request: Request,
  ownerId: string,
  login: string,
  row: { id: string; name: string },
) {
  return repositoryIdentity(row.id, organizationOwnerIdentity(request, ownerId, login), row.name)
}
export function repositoryIdentity<T extends ReturnType<typeof repositoryOwner>>(
  id: string,
  owner: T,
  name: string,
) {
  const { login } = owner
  const { html_url, url } = repositoryPaths(login, name)
  return {
    id,
    node_id: 'Repository:' + id,
    name,
    owner,
    full_name: login + '/' + name,
    html_url,
    url,
    collaborators_url: url + '/collaborators{/collaborator}',
    issues_url: url + '/issues{/number}',
    issue_comment_url: url + '/issues/{issue_number}/comments',
    pulls_url: url + '/pulls{/number}',
    forks_url: url + '/forks',
    branches_url: url + '/branches{/branch}',
    commits_url: url + '/commits{/sha}',
    contents_url: url + '/contents/{+path}',
    compare_url: url + '/compare/{base}...{head}',
    tags_url: url + '/tags',
    contributors_url: url + '/contributors',
    stargazers_url: url + '/stargazers',
    subscribers_url: url + '/subscribers',
    archive_url: url + '/zipball/{ref}',
    assignees_url: url + '/assignees{/user}',
    comments_url: url + '/comments{/number}',
    deployments_url: url + '/deployments',
    downloads_url: url + '/downloads',
    events_url: url + '/events',
    hooks_url: url + '/hooks',
    issue_events_url: url + '/issues/events{/number}',
    languages_url: url + '/languages',
    merges_url: url + '/merges',
    notifications_url: url + '/notifications{?since,all,participating}',
    releases_url: url + '/releases{/id}',
    statuses_url: url + '/statuses/{sha}',
    subscription_url: url + '/subscription',
    teams_url: url + '/teams',
    labels_url: url + '/labels',
    milestones_url: url + '/milestones',
  }
}

/** A member query can cross owners. Never turn the viewer's login into a repository address. */
export function directoryIdentity(
  row: Omit<RepositorySnapshot, 'visibility'> & {
    id: string
    name: string
    description?: string
    homepage?: string
    visibility?: { visible: boolean; kind?: string }
  },
  owner: ReturnType<typeof repositoryOwner> | undefined,
  scope?: string,
) {
  return {
    ...(owner && scope !== 'member' ? repositoryIdentity(row.id, owner, row.name) : {}),
    ...repositoryState(row),
  }
}

const featureFields = {
  has_issues: v.boolean(),
  has_wiki: v.boolean(),
  has_projects: v.boolean(),
  has_discussions: v.boolean(),
  allow_forking: v.boolean(),
  allow_update_branch: v.boolean(),
  allow_merge_commit: v.boolean(),
  has_pull_requests: v.boolean(),
}
// Data revisions preserve history and require an explicit, authorized publication.
const disabled = v.optional(v.literal(false))
export const publicationPolicy = {
  allow_squash_merge: disabled,
  allow_rebase_merge: disabled,
  allow_auto_merge: disabled,
  delete_branch_on_merge: disabled,
  use_squash_pr_title_as_default: disabled,
  squash_merge_commit_title: v.optional(v.never('No consolidated revisions')),
  squash_merge_commit_message: v.optional(v.never('No consolidated revisions')),
  merge_commit_title: v.optional(v.literal('PR_TITLE')),
  merge_commit_message: v.optional(v.literal('BLANK')),
}
export const repositoryFeatureInput = v.partial(v.object(featureFields)).entries
const featureSchema = v.object(repositoryFeatureInput)
export function featurePatch(fields: v.InferOutput<typeof featureSchema>) {
  const patch = {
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
export const repositoryFeatureFields = {
  ...featureFields,
  has_pages: v.boolean(),
}
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
export const repositorySocialFields = {
  forks: count,
  forks_count: count,
  network_count: count,
  watchers: count,
  watchers_count: count,
  stargazers_count: count,
  subscribers_count: count,
}
// GitHub REST retains both legacy watcher aliases for stars.
/** Count authorized direct forks and all readable derivatives of the same root separately. */
export function repositorySocialCounts(
  stars: number,
  subscribers: number,
  forks: number,
  network: number,
) {
  return {
    forks,
    forks_count: forks,
    network_count: network,
    watchers: stars,
    watchers_count: stars,
    stargazers_count: stars,
    subscribers_count: subscribers,
  }
}
const historyFields = {
  size: count,
  language: v.nullable(v.string()),
  ...repositorySocialFields,
  open_issues: count,
  open_issues_count: count,
  created_at: v.string(),
  updated_at: v.string(),
  pushed_at: v.pipe(v.string(), v.isoTimestamp()),
  last_snapshot_at: v.nullable(v.pipe(v.string(), v.isoTimestamp())),
  default_branch: v.pipe(v.string(), v.nonEmpty()),
  fork: v.boolean(),
}
export const repositoryDetailFields = {
  ...repositoryFeatureFields,
  mirror_url: v.nullable(v.string()),
  license: v.null(),
  disabled: v.boolean(),
  ...historyFields,
  description: v.nullable(v.string()),
  homepage: v.nullable(v.string()),
  private: v.boolean(),
  archived: v.boolean(),
  visibility: v.picklist(['public', 'private', 'internal']),
  governanceVersion: v.optional(count),
  visibilityVersion: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
}
// Directory summaries can omit protected history. GET and PATCH detail cannot.
export const repositoryStateFields = {
  ...repositoryDetailFields,
  ...v.partial(v.object(historyFields)).entries,
}
type RepositorySnapshot = {
  features?: RepositoryFeatures
  governanceVersion?: number
  description?: string
  homepage?: string
  archived?: boolean
  summaryOnly?: boolean
  visibility?: { visible: boolean; version?: number; kind?: string }
  createdAt?: number
  modifiedAt?: number
  pushedAt?: number
  versionStartedAt?: number
  defaultBranch?: string
  forkCount?: number
  networkCount?: number
  language?: string | null
  stars?: number
  subscribers?: number
  openWork?: number
  retainedBytes?: number
  historyLoaded?: boolean
  fork?: boolean
}
export function repositoryState(row: RepositorySnapshot) {
  const visibility =
    row.visibility?.kind === 'internal'
      ? 'internal'
      : row.visibility?.visible
        ? 'public'
        : 'private'
  const basic = {
    ...repositoryFeatures(row.features),
    // Local copies retain lineage but never synchronize with an external mirror.
    mirror_url: null,
    license: null,
    disabled: false,
    description: row.description ?? null,
    homepage: row.homepage ?? null,
    private: visibility !== 'public',
    visibility,
    archived: row.archived === true,
  } as const
  if (row.summaryOnly) return basic
  const published = row.pushedAt ?? (row.historyLoaded ? row.versionStartedAt : undefined)
  return {
    ...basic,
    ...(row.retainedBytes !== undefined && { size: Math.ceil(row.retainedBytes / 1024) }),
    ...(row.language !== undefined && { language: row.language }),
    ...(row.stars !== undefined &&
      row.subscribers !== undefined &&
      row.forkCount !== undefined &&
      row.networkCount !== undefined &&
      repositorySocialCounts(row.stars, row.subscribers, row.forkCount, row.networkCount)),
    ...(row.openWork !== undefined && {
      open_issues: row.openWork,
      open_issues_count: row.openWork,
    }),
    ...(row.governanceVersion !== undefined && { governanceVersion: row.governanceVersion }),
    visibilityVersion: row.visibility?.version ?? 0,
    ...(row.createdAt !== undefined && { created_at: new Date(row.createdAt).toISOString() }),
    ...(row.modifiedAt !== undefined && { updated_at: new Date(row.modifiedAt).toISOString() }),
    ...(row.defaultBranch && { default_branch: row.defaultBranch }),
    ...(row.fork !== undefined && { fork: row.fork }),
    ...(published !== undefined && {
      pushed_at: new Date(published).toISOString(),
      last_snapshot_at: row.pushedAt === undefined ? null : new Date(row.pushedAt).toISOString(),
    }),
  }
}

const detailState = v.object(repositoryDetailFields)
export function repositoryDetail(row: RepositorySnapshot) {
  if (row.summaryOnly || !row.historyLoaded) return
  const parsed = v.safeParse(detailState, repositoryState(row))
  return parsed.success ? parsed.output : undefined
}

export { snapshotLanguages } from '../domain/repository-version-control-data-document.entity.ts'
