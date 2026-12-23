import {
  publicUser,
  repositoryDetailFields,
  repositoryIdentityFields,
  repositoryPaths,
} from './repository-projection.schema.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

import {
  branch,
  change,
  commit,
  entry,
  request,
} from './repository-version-control-read-version-control.contract.ts'

export const resource = { ownerId: resourceFieldSchema, repositoryId: v.pipe(v.string(), v.uuid()) }
export const ref = resourceFieldSchema
export const failure = v.object({
  message: v.string(),
  status: v.picklist(['not-found', 'forbidden', 'conflict', 'invalid', 'limit', 'unauthenticated']),
})
export const branchSchema = branch
const identity = v.object({ name: v.optional(v.string()), date: v.string() })
const parent = v.object({ sha: v.string(), url: v.string(), html_url: v.string() })
const metadata = {
  author: identity,
  committer: identity,
  url: v.string(),
  message: v.string(),
  comment_count: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  tree: v.object({ sha: v.string(), url: v.string() }),
}
export const revisionFields = {
  ...parent.entries,
  node_id: v.string(),
  comments_url: v.string(),
  author: v.nullable(publicUser),
  committer: v.nullable(publicUser),
  parents: v.array(parent),
  commit: v.object(metadata),
}
export const commitSchema = v.object({ ...commit.entries, ...revisionFields })
export const commitDetail = v.object({ ...commit.entries, ...metadata })
export const contentSchema = entry
export { countLineChanges } from '../domain/repository-version-control-line-changes.service.ts'
export type { PullView } from '../ports/outbound/repository-store.out-port.ts'
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const link = v.object({ href: v.string() })
const endpoint = v.object({
  label: v.string(),
  ref: v.string(),
  sha: v.string(),
  user: repositoryIdentityFields.owner,
  repo: v.object({
    ...repositoryIdentityFields,
    ...repositoryDetailFields,
    has_downloads: v.literal(true),
  }),
})
export const pullFields = {
  _links: v.object({
    self: link,
    html: link,
    issue: link,
    comments: link,
    commits: link,
    review_comments: link,
    review_comment: link,
    statuses: link,
  }),
  assignee: v.null(),
  labels: v.strictTuple([]),
  base: endpoint,
  head: endpoint,
  body: v.nullable(v.string()),
  closed_at: v.nullable(v.string()),
  comments_url: v.string(),
  commits_url: v.string(),
  created_at: v.string(),
  diff_url: v.string(),
  html_url: v.string(),
  id: repositoryIdentityFields.id,
  node_id: v.string(),
  issue_url: v.string(),
  merge_commit_sha: v.nullable(v.string()),
  merged_at: v.nullable(v.string()),
  milestone: v.null(),
  number: count,
  patch_url: v.string(),
  review_comment_url: v.string(),
  review_comments_url: v.string(),
  statuses_url: v.string(),
  state: v.picklist(['open', 'closed']),
  locked: v.boolean(),
  title: v.string(),
  updated_at: v.string(),
  url: v.string(),
  user: publicUser,
  author_association: v.picklist(['OWNER', 'NONE']),
  auto_merge: v.null(),
  additions: count,
  changed_files: count,
  comments: count,
  commits: count,
  deletions: count,
  mergeable: v.boolean(),
  mergeable_state: v.string(),
  merged: v.boolean(),
  maintainer_can_modify: v.boolean(),
  merged_by: v.nullable(publicUser),
  review_comments: count,
  draft: v.boolean(),
}
export const pullSchema = v.object({
  ...pullFields,
  request,
  changes: v.array(change),
  mergeable: v.boolean(),
  currentBaseCommitId: v.optional(resourceFieldSchema),
  currentHeadCommitId: v.optional(resourceFieldSchema),
})
export const tagSchema = v.object({
  node_id: v.string(),
  zipball_url: v.string(),
  tarball_url: v.string(),
  commit: v.object({ sha: v.string(), url: v.string() }),
  name: v.pipe(v.string(), resourceFieldSchema),
  commitId: resourceFieldSchema,
  createdBy: resourceFieldSchema,
  createdAt: v.number(),
})
export const forkSchema = v.object({
  ...repositoryIdentityFields,
  private: v.boolean(),
  description: v.nullable(v.string()),
  id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1500)),
  node_id: v.string(),
  updated_at: v.pipe(v.string(), v.isoTimestamp()),
  fork: v.literal(true),
  created_at: v.pipe(v.string(), v.isoTimestamp()),
  repositoryId: resourceFieldSchema,
  ownerId: resourceFieldSchema,
  name: v.pipe(v.string(), resourceFieldSchema),
  createdAt: v.number(),
  updatedAt: v.number(),
})
export const changeSchema = change

const positive = v.pipe(v.string(), v.regex(/^[1-9][0-9]*$/), v.transform(Number), v.safeInteger())
export const pagination = {
  page: v.optional(positive, '1'),
  per_page: v.optional(v.pipe(positive, v.maxValue(100)), '30'),
}

export const versionWrite = {
  ...resource,
  subject: resourceFieldSchema,
  requestId: v.pipe(v.string(), v.uuid()),
}
export const pullEdit = {
  maintainer_can_modify: v.optional(v.boolean()),
  title: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200)),
  body: v.optional(v.pipe(v.string(), v.maxLength(2048))),
  draft: v.optional(v.boolean()),
}
export const pullReceipt = v.union([v.object({ status: v.literal('ok'), ...pullFields }), failure])

const attribution = v.strictObject({
  name: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(100)),
  email: v.pipe(v.string(), v.maxLength(254), v.email()),
})
export const contentAttribution = {
  author: v.optional(attribution),
  committer: v.optional(attribution),
}
export const documentReceipt = v.union([
  v.object({
    status: v.literal('ok'),
    commitId: resourceFieldSchema,
    content: v.nullable(
      v.object({
        type: v.literal('file'),
        name: v.string(),
        path: v.string(),
        sha: resourceFieldSchema,
        size: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
        url: v.string(),
      }),
    ),
    commit: v.object({ sha: resourceFieldSchema, url: v.string() }),
  }),
  failure,
])
export function contentReceipt(
  route: { owner: string; repo: string; path: string },
  commitId: string,
  content: string | null,
) {
  const { url } = repositoryPaths(route.owner, route.repo)
  const revision = encodeURIComponent(commitId)
  return {
    status: 'ok' as const,
    commitId,
    commit: { sha: commitId, url: url + '/commits/' + revision },
    content:
      content === null
        ? null
        : {
            type: 'file' as const,
            name: route.path,
            path: route.path,
            sha: commitId,
            size: new TextEncoder().encode(content).length,
            url: url + '/contents/' + encodeURIComponent(route.path) + '?ref=' + revision,
          },
  }
}
