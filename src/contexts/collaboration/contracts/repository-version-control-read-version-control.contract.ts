import * as v from 'valibot'
import { dataFormats } from '../domain/repository-version-control-data-document.entity.ts'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

export const branch = v.object({
  repositoryId: resourceFieldSchema,
  rootRepositoryId: resourceFieldSchema,
  name: resourceFieldSchema,
  protected: v.optional(v.boolean()),
  headCommitId: v.nullable(resourceFieldSchema),
  createdBy: resourceFieldSchema,
  createdAt: v.number(),
})
const entryFields = {
  resourceId: resourceFieldSchema,
  sourceRepositoryId: resourceFieldSchema,
  revisionId: resourceFieldSchema,
}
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
  id: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  rootRepositoryId: resourceFieldSchema,
  parentId: v.nullable(resourceFieldSchema),
  parentIds: v.optional(v.array(resourceFieldSchema)),
  authorId: resourceFieldSchema,
  committedAt: v.number(),
  message: v.string(),
  snapshot: v.array(entry),
})
const endpoint = v.object({
  repositoryId: resourceFieldSchema,
  name: resourceFieldSchema,
  headCommitId: resourceFieldSchema,
})
const pullFields = {
  id: resourceFieldSchema,
  number: v.number(),
  repositoryId: resourceFieldSchema,
  rootRepositoryId: resourceFieldSchema,
  title: v.string(),
  body: v.optional(v.string()),
  updatedAt: v.optional(v.number()),
  maintainerCanModify: v.optional(v.boolean()),
  draft: v.optional(v.boolean()),
  revision: v.optional(v.number()),
  requestedReviewers: v.optional(v.array(resourceFieldSchema)),
  reviews: v.optional(
    v.array(
      v.object({
        id: resourceFieldSchema,
        actorId: resourceFieldSchema,
        headCommitId: resourceFieldSchema,
        baseCommitId: resourceFieldSchema,
        verdict: v.picklist(['approved', 'changes-requested', 'commented']),
        body: v.string(),
        submittedAt: v.number(),
        dismissedAt: v.optional(v.number()),
      }),
    ),
  ),
  closedHistory: v.optional(v.array(v.object({ actorId: resourceFieldSchema, at: v.number() }))),
  comments: v.optional(
    v.array(
      v.object({
        id: resourceFieldSchema,
        actorId: resourceFieldSchema,
        body: v.string(),
        createdAt: v.number(),
        resourceId: v.optional(resourceFieldSchema),
        headCommitId: v.optional(resourceFieldSchema),
      }),
    ),
  ),
  authorId: resourceFieldSchema,
  createdAt: v.number(),
  base: endpoint,
  head: endpoint,
}
export const request = v.variant('state', [
  v.object({ ...pullFields, state: v.literal('open') }),
  v.object({
    ...pullFields,
    state: v.literal('closed'),
    closedBy: resourceFieldSchema,
    closedAt: v.number(),
  }),
  v.object({
    ...pullFields,
    state: v.literal('merged'),
    mergedBy: resourceFieldSchema,
    mergedAt: v.number(),
    mergeCommitId: resourceFieldSchema,
  }),
])
export const change = v.variant('kind', [
  v.object({ kind: v.literal('added'), after: entry }),
  v.object({ kind: v.literal('removed'), before: entry }),
  v.object({ kind: v.literal('modified'), before: entry, after: entry }),
])

/** Bounded, authorized version workspace projection for the branch/history/review UI. */
export const readVersionControlContract = {
  operationId: 'repository.versionControl.read',
  authentication: 'required',
  input: v.strictObject({
    subject: resourceFieldSchema,
    ownerId: resourceFieldSchema,
    repositoryId: v.pipe(v.string(), v.uuid()),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      observedAt: v.number(),
      canWrite: v.boolean(),
      canDownload: v.boolean(),
      canFork: v.boolean(),
      canManage: v.boolean(),
      metadata: v.object({
        version: v.number(),
        topics: v.array(v.string()),
        properties: v.array(v.object({ name: v.string(), value: v.string() })),
        isTemplate: v.boolean(),
      }),
      tags: v.array(
        v.object({
          name: resourceFieldSchema,
          commitId: resourceFieldSchema,
          createdBy: resourceFieldSchema,
          createdAt: v.number(),
        }),
      ),
      defaultBranch: v.nullable(resourceFieldSchema),
      branches: v.array(branch),
      commits: v.array(commit),
      pulls: v.array(
        v.object({
          headOwnerId: resourceFieldSchema,
          commitCount: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
          request,
          changes: v.array(change),
          mergeable: v.boolean(),
          currentBaseCommitId: v.optional(resourceFieldSchema),
          currentHeadCommitId: v.optional(resourceFieldSchema),
        }),
      ),
      forks: v.array(
        v.object({
          repositoryId: resourceFieldSchema,
          ownerId: resourceFieldSchema,
          name: resourceFieldSchema,
          createdAt: v.number(),
          updatedAt: v.number(),
        }),
      ),
      upstream: v.optional(
        v.object({ repositoryId: resourceFieldSchema, ownerId: resourceFieldSchema }),
      ),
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
