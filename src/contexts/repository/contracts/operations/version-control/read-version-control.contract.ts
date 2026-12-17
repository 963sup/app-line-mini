import * as v from 'valibot'
import { dataFormats } from '../../../domain/commits/data-document.ts'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

export const branch = v.object({
  repositoryId: id,
  rootRepositoryId: id,
  name: id,
  protected: v.optional(v.boolean()),
  headCommitId: v.nullable(id),
  createdBy: id,
  createdAt: v.number(),
})
const entryFields = { resourceId: id, sourceRepositoryId: id, revisionId: id }
export const entry = v.union([
  v.object({ ...entryFields, kind: v.picklist(['file', 'wiki']) }),
  v.object({
    ...entryFields,
    kind: v.literal('data'),
    format: v.optional(v.picklist(dataFormats)),
    content: v.string(),
  }),
])
export const commit = v.object({
  id,
  repositoryId: id,
  rootRepositoryId: id,
  parentId: v.nullable(id),
  parentIds: v.optional(v.array(id)),
  authorId: id,
  committedAt: v.number(),
  message: v.string(),
  snapshot: v.array(entry),
})
const endpoint = v.object({ repositoryId: id, name: id, headCommitId: id })
const pullFields = {
  id,
  number: v.number(),
  repositoryId: id,
  rootRepositoryId: id,
  title: v.string(),
  body: v.optional(v.string()),
  draft: v.optional(v.boolean()),
  revision: v.optional(v.number()),
  requestedReviewers: v.optional(v.array(id)),
  reviews: v.optional(
    v.array(
      v.object({
        id,
        actorId: id,
        headCommitId: id,
        baseCommitId: id,
        verdict: v.picklist(['approved', 'changes-requested', 'commented']),
        body: v.string(),
        submittedAt: v.number(),
        dismissedAt: v.optional(v.number()),
      }),
    ),
  ),
  closedHistory: v.optional(v.array(v.object({ actorId: id, at: v.number() }))),
  comments: v.optional(
    v.array(
      v.object({
        id,
        actorId: id,
        body: v.string(),
        createdAt: v.number(),
        resourceId: v.optional(id),
        headCommitId: v.optional(id),
      }),
    ),
  ),
  authorId: id,
  createdAt: v.number(),
  base: endpoint,
  head: endpoint,
}
export const request = v.variant('state', [
  v.object({ ...pullFields, state: v.literal('open') }),
  v.object({ ...pullFields, state: v.literal('closed'), closedBy: id, closedAt: v.number() }),
  v.object({
    ...pullFields,
    state: v.literal('merged'),
    mergedBy: id,
    mergedAt: v.number(),
    mergeCommitId: id,
  }),
])
export const change = v.variant('kind', [
  v.object({ kind: v.literal('added'), after: entry }),
  v.object({ kind: v.literal('removed'), before: entry }),
  v.object({ kind: v.literal('modified'), before: entry, after: entry }),
])

/** Bounded, authorized version workspace projection for the branch/history/review UI. */
export const contract = {
  operationId: 'repository.versionControl.read',
  authentication: 'required',
  input: v.strictObject({ subject: id, ownerId: id, repositoryId: v.pipe(v.string(), v.uuid()) }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      observedAt: v.number(),
      canWrite: v.boolean(),
      canFork: v.boolean(),
      canManage: v.boolean(),
      metadata: v.object({
        version: v.number(),
        topics: v.array(v.string()),
        properties: v.array(v.object({ name: v.string(), value: v.string() })),
        isTemplate: v.boolean(),
      }),
      tags: v.array(v.object({ name: id, commitId: id, createdBy: id, createdAt: v.number() })),
      defaultBranch: v.nullable(id),
      branches: v.array(branch),
      commits: v.array(commit),
      pulls: v.array(
        v.object({
          request,
          changes: v.array(change),
          mergeable: v.boolean(),
          currentBaseCommitId: v.optional(id),
          currentHeadCommitId: v.optional(id),
        }),
      ),
      forks: v.array(
        v.object({
          repositoryId: id,
          ownerId: id,
          name: id,
          createdAt: v.number(),
          updatedAt: v.number(),
        }),
      ),
      upstream: v.optional(v.object({ repositoryId: id, ownerId: id })),
    }),
    v.object({
      status: v.picklist([
        'not-found',
        'forbidden',
        'conflict',
        'invalid',
        'limit',
        'unauthenticated',
      ]),
    }),
  ]),
} as const
