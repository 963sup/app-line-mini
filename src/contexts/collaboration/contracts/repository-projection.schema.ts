import * as v from 'valibot'
import {
  organizationIdentity,
  organizationSummary,
} from '../../governance/contracts/organization-public.api.ts'
import { repositoryRoles } from './repository-role.schema.ts'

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
  summaryOnly: v.optional(v.literal(true)),
  visibility: v.optional(v.object({ visible: v.boolean(), version: v.number() })),
  archived: v.optional(v.literal(true)),
}

export const repositoryIdentityFields = {
  id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1500)),
  node_id: v.string(),
  name: v.string(),
  owner: v.object({ login: v.string() }),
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
}
export const organizationRepositoryFields = {
  ...repositoryIdentityFields,
  owner: v.object({
    ...organizationSummary.entries,
    type: v.literal('Organization'),
    html_url: v.string(),
  }),
}
export function organizationRepositoryIdentity(
  request: Request,
  ownerId: string,
  login: string,
  row: { id: string; name: string },
) {
  return {
    ...repositoryIdentity(row.id, login, row.name),
    owner: {
      ...organizationIdentity(request, login, ownerId),
      type: 'Organization' as const,
      html_url: new URL('/' + encodeURIComponent(login), request.url).href,
    },
  }
}
export function repositoryIdentity(id: string, login: string, name: string) {
  const html_url = '/' + encodeURIComponent(login) + '/' + encodeURIComponent(name)
  const url = '/api/repos' + html_url
  return {
    id,
    node_id: 'Repository:' + id,
    name,
    owner: { login },
    full_name: login + '/' + name,
    html_url,
    url,
    collaborators_url: url + '/collaborators{/collaborator}',
    issues_url: url + '/issues{/number}',
    issue_comment_url: url + '/issues/comments{/number}',
    pulls_url: url + '/pulls{/number}',
    forks_url: url + '/forks',
    branches_url: url + '/branches{/branch}',
    commits_url: url + '/commits{/sha}',
    contents_url: url + '/contents/{+path}',
    compare_url: url + '/compare/{base}...{head}',
    tags_url: url + '/tags',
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
  login: string | undefined,
  scope?: string,
) {
  return {
    ...(login && scope !== 'member' ? repositoryIdentity(row.id, login, row.name) : {}),
    ...repositoryState(row),
  }
}

// Availability is platform-wide. Archival restricts writes, not access to those modules.
// Project links and document reviews are supported. Hosting a separate Pages site is not.
export const repositoryFeatures = {
  has_issues: true,
  has_wiki: true,
  has_discussions: true,
  has_projects: true,
  has_pages: false,
} as const
export const repositoryFeatureFields = {
  has_issues: v.boolean(),
  has_wiki: v.boolean(),
  has_discussions: v.boolean(),
  has_projects: v.boolean(),
  has_pages: v.boolean(),
}
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
export const repositoryStateFields = {
  ...repositoryFeatureFields,
  open_issues: v.optional(count),
  open_issues_count: v.optional(count),
  description: v.nullable(v.string()),
  homepage: v.nullable(v.string()),
  private: v.boolean(),
  archived: v.boolean(),
  visibility: v.picklist(['public', 'private', 'internal']),
  visibilityVersion: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  created_at: v.optional(v.string()),
  updated_at: v.optional(v.string()),
  pushed_at: v.optional(v.nullable(v.string())),
  default_branch: v.optional(v.string()),
  fork: v.optional(v.boolean()),
}
type RepositorySnapshot = {
  description?: string
  homepage?: string
  archived?: boolean
  summaryOnly?: boolean
  visibility?: { visible: boolean; version?: number; kind?: string }
  createdAt?: number
  modifiedAt?: number
  pushedAt?: number
  defaultBranch?: string
  openWork?: number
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
    ...repositoryFeatures,
    description: row.description ?? null,
    homepage: row.homepage ?? null,
    private: visibility !== 'public',
    visibility,
    archived: row.archived === true,
  } as const
  if (row.summaryOnly) return basic
  return {
    ...basic,
    ...(row.openWork !== undefined && {
      open_issues: row.openWork,
      open_issues_count: row.openWork,
    }),
    visibilityVersion: row.visibility?.version ?? 0,
    ...(row.createdAt !== undefined && { created_at: new Date(row.createdAt).toISOString() }),
    ...(row.modifiedAt !== undefined && { updated_at: new Date(row.modifiedAt).toISOString() }),
    ...(row.defaultBranch && { default_branch: row.defaultBranch }),
    ...(row.fork !== undefined && { fork: row.fork }),
    ...((row.historyLoaded || row.pushedAt !== undefined) && {
      pushed_at: row.pushedAt === undefined ? null : new Date(row.pushedAt).toISOString(),
    }),
  }
}
